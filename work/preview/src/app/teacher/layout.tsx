import {current} from '@/lib/accounts'
import {redirect} from 'next/navigation'
export default async function Layout({children}:{children:React.ReactNode}){
 const user=await current()
 if(!user)redirect('/login')
 if(user.role!=='teacher')redirect('/')
 return children
}
