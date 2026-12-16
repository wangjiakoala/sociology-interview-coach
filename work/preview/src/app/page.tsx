import {StudentWorkspace} from '@/components/student-workspace'
import {current} from '@/lib/accounts'
import {redirect} from 'next/navigation'
export default async function HomePage({searchParams}:{searchParams:Promise<{course?:string}>}){
 const user=await current()
 const {course}=await searchParams
 if(!user)redirect('/login'+(course?'?course='+encodeURIComponent(course):''))
 if(user.role==='teacher')redirect('/teacher')
 return <StudentWorkspace/>
}
