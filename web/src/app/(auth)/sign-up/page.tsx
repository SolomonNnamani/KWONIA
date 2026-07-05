import SignUp from "./Sign-up"
import { Metadata } from "next"
import { Suspense } from "react"
export const metadata: Metadata = {
  title: "Create Account — KAOWN",
  description: "Join KAOWN. Create your account and start competing for real naira prizes.",
}

export default function SignUpPage(){
    return(
        <Suspense>

            <SignUp/>


        </Suspense>
    )
}