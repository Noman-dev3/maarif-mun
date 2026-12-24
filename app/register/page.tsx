import Registration from "@/components/site/Registration";
import {SiteProvider} from "@/lib/site";
export const metadata={title:"Register | Maarif MUN"};
export default function RegisterPage(){return <SiteProvider><main id="top" className="min-h-svh"><div className="wrap pt-6"><a href="/" className="text-sm font-semibold text-teal-d">← Maarif MUN home</a></div><Registration/></main></SiteProvider>}
