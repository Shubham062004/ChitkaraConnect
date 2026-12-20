import { Navigation } from "@/components/navigation";

export default function AppLayout({children}:{children:React.ReactNode}) {
 return <div className="shell"><main className="screen">{children}</main><Navigation/></div>
}
