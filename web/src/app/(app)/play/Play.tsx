"use client";
import { usePing } from "@/hooks/usePing";
import Link from "next/link";
import { FaUser } from "react-icons/fa";
import { FaUserFriends } from "react-icons/fa";
import { FaUsers } from "react-icons/fa";


const formatBox = [
    {
        label:"1v1 Showdown",
        type: "Head-to-Head",
        text:  "Ultimate single combat. Test your knowledge against one opponent",
        icon: <FaUser/>,
        playersNo: 125,
        image:"/2v2_bg"
    },
    {
        label:"2v2 Team Battle",
        type: "Team Competition",
        text:  "Collaborate with a teammate to dominate the trivia arena",
        icon: <FaUserFriends/>,
        playersNo: 1234,
        image:"/2v2_bg"
    },
    {
        label:"5v5 Squad War",
        type: "Squad Warfare",
        text:  "Lead your squad to victory in the ultimate team trivia championship",
        icon: <FaUsers/>,
        playersNo: "2254",
        image:"/5v5_bg"
    }
]





export default function Play() {
  const { ms, quality } = usePing();

  return (
    <div className="relative">
      {/**For connection... */}

      <div
        className=" absolute right-0 flex items-center gap-1 px-5 "
        style={{
          color: quality.color,
        }}
      >
        <p>{quality.icon} </p>
        <p>
          <span className="text-[11px] md:text-xs">{ms}ms</span>{" "}
        </p>
      </div>


        {/**Format GRid */}
        <div>
            {/**Heading */}
            <div className="space-y-3">
<h2 className="">Play</h2>
<small>Choose your competition format and stakes</small>
            </div>


            {/**Format */}
            <div>
                <h3>Choose Format</h3>
                
                <div className="flex flex-col sm:flex-row">


                </div>
            </div>
            



        </div>



    </div>
  );
}
