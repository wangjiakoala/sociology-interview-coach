'use client';

import { useCallback, useEffect, useState, useRef } from 'react';
import {
  createEmptyState,
  createSampleState,
  makeId,
  restoreState,

  type CourseState,
} from '@/lib/course';

export type StateUpdater = Partial<CourseState> | ((previous: CourseState) => CourseState);

export let flushForm:()=>Promise<boolean>=async()=>true
export function useCourseStore() {
  const [state, setState] = useState<CourseState>(createEmptyState);
  const [hydrated, setHydrated] = useState(false);

  const account=useRef({uid:0,version:0,login:'',saved:''})
  const [saving,setSaving]=useState('正在读取')
  useEffect(()=>{
    let live=true
    fetch('/api/forms').then(async res=>{
      if(!res.ok)throw Error()
      const {user,version,state:data,code}=await res.json()
      if(!live)return
      const value=data?restoreState(data):createEmptyState()
      if(user.role==='student'){
        value.cover.number=user.login
        sessionStorage.setItem('uid',String(user.id))
        sessionStorage.setItem('studentDemo',user.demo?'yes':'no')
        if(code)sessionStorage.setItem('class:'+user.id,JSON.stringify({code,version:0}))
        account.current={uid:user.id,version,login:user.login,saved:JSON.stringify(value)}
      }
      setState(value);setSaving(data?'已自动保存':'自动保存已开启');setHydrated(true)
    }).catch(()=>{if(live)location.replace('/login')})
    return ()=>{live=false}
  },[])
  const queue=useRef(Promise.resolve(true))
  useEffect(()=>{
    const a=account.current
    if(!hydrated||!a.uid)return
    if(state.cover.number!==a.login){
      setState({...state,cover:{...state.cover,number:a.login}})
      return
    }
    const body=JSON.stringify(state)
    if(body!==a.saved)setSaving('正在保存')
    const save=()=>queue.current=queue.current.then(async()=>{
      if(a.saved===body){setSaving('已自动保存');return true}
      try{
        const res=await fetch('/api/forms',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({uid:a.uid,version:a.version,state})})
        if(!res.ok)throw Error()
        a.version=(await res.json()).version;a.saved=body;setSaving('已自动保存');return true
      }catch{setSaving('保存失败，请检查登录或刷新');return false}
    })
    flushForm=save
    const timer=setTimeout(save,350)
    const warn=(event:BeforeUnloadEvent)=>{if(a.saved!==body){event.preventDefault();event.returnValue=true}}
    window.addEventListener('beforeunload',warn)
    return ()=>{clearTimeout(timer);window.removeEventListener('beforeunload',warn)}
  },[hydrated,state])

  const update = useCallback((updater: StateUpdater) => {
    setState(previous => typeof updater === 'function' ? updater(previous) : { ...previous, ...updater });
  }, []);

  const log = useCallback((text: string) => {
    update(previous => ({
      ...previous,
      logs: [...previous.logs, { id: makeId('log'), text, createdAt: new Date().toISOString() }].slice(-200),
    }));
  }, [update]);

  const loadSample = useCallback(() => {
    setState(createSampleState());
  }, []);

  const reset = useCallback(() => {
    setState(createEmptyState());
  }, []);

  return { saving, state, hydrated, update, log, loadSample, reset };
}

export type CourseStore = ReturnType<typeof useCourseStore>;
