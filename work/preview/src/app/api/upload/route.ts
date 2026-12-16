import {current,denied} from '@/lib/accounts'
import { NextResponse } from 'next/server';
import { savePhoto } from '@/lib/local-photos';
import sharp, { type Metadata } from 'sharp';

export const runtime = 'nodejs';
const MAX_IMAGE_SIZE = 20 * 1024 * 1024;
const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
const allowedExtensions = /\.(jpe?g|png|webp)$/i;
const supportedFormats = new Set(['jpeg', 'png', 'webp']);

export async function POST(request: Request) {
  if(!await current())return denied()
  try {
    const form = await request.formData();
    const file = form.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ error: '请选择要上传的现场照片。' }, { status: 400 });
    }
    if (!allowedTypes.has(file.type) && !allowedExtensions.test(file.name)) {
      return NextResponse.json({ error: '仅支持 JPG、PNG 或 WebP 照片；HEIC 请先转换为 JPG。' }, { status: 415 });
    }
    if (file.size > MAX_IMAGE_SIZE) {
      return NextResponse.json({ error: '单张照片不能超过 20MB，请压缩后重试。' }, { status: 413 });
    }
    const safeName = file.name.replace(/[\\/]/g, '_').trim().slice(0, 255) || `fieldwork-${Date.now()}.jpg`;
    const content = Buffer.from(await file.arrayBuffer());
    let metadata: Metadata;
    try {
      metadata = await sharp(content).metadata();
    } catch {
      return NextResponse.json({ error: '无法识别图片内容，请上传有效的 JPG、PNG 或 WebP 原图。' }, { status: 415 });
    }
    if (!metadata.format || !supportedFormats.has(metadata.format)) {
      return NextResponse.json({ error: '图片格式不受支持，请使用 JPG、PNG 或 WebP；HEIC 请先转换为 JPG。' }, { status: 415 });
    }
    let width = metadata.width ?? 0;
    let height = metadata.height ?? 0;
    if (metadata.orientation && metadata.orientation >= 5 && metadata.orientation <= 8) {
      [width, height] = [height, width];
    }
    if (!width || !height) {
      return NextResponse.json({ error: '无法读取图片尺寸，请换用未损坏的照片原图。' }, { status: 400 });
    }
    if (Math.min(width, height) < 800) {
      return NextResponse.json({ error: `当前图片为 ${width} × ${height} 像素，短边低于 800 像素，请重新上传清晰原图。` }, { status: 422 });
    }

    let output = content;
    let outputName = safeName;
    if (metadata.format === 'webp') {
      output = await sharp(content).rotate().jpeg({ quality: 92 }).toBuffer();
      outputName = `${safeName.replace(/\.[^.]+$/, '') || 'fieldwork'}.jpg`;
    }
    const fileId = await savePhoto(output);
    return NextResponse.json({ fileId, name: outputName, width, height });
  } catch (error) {
    console.error('[upload] image upload failed', error);
    return NextResponse.json({ error: '照片上传失败，请稍后重试。' }, { status: 502 });
  }
}
