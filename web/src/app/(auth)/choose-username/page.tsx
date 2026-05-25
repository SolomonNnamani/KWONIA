
import ChooseUsername from "./ChooseUsername";

import { Metadata } from "next"
export const metadata: Metadata = {
  title: "Choose Your Username",
  description: " This is how other players will know you. Make it yours.",
}

export default function OtpPage() {
  return (
   <div>
      <ChooseUsername/>
    </div>
  );
}
