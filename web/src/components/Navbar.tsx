"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect, useRef } from "react";
import { MdHome, MdStorefront, MdHistory } from "react-icons/md";
import { HiNewspaper, HiOutlineUserGroup } from "react-icons/hi";
import {
  IoGameControllerOutline,
  IoFlameOutline,
  IoChatbubbleOutline,
  IoSettingsOutline,
  IoHelpCircleOutline,
  IoLogOutOutline,
} from "react-icons/io5";
import { RiUserLine } from "react-icons/ri";
import { FaCrown } from "react-icons/fa";
import Logo from "./Logo";
import { FaRegBell } from "react-icons/fa";

// ── Dummy user (swap with API/Zustand later) ──────────────────────────────────
const dummyUser = {
  username: "Biggest Wiz",
  rank: "ROOKIE",
  avatar: null as string | null,
  getkoin: 4500,
  followers: 1200,
  following: 850,
  isOnline: true,
  is_premium: false,
  unread_chats: 3, // from API
  notifications: 5, // from API
};

// ── Nav arrays ────────────────────────────────────────────────────────────────
const floatingNavbar = [
  { icon: <MdHome />, link: "/home", label: "Home" },
  { icon: <HiNewspaper />, link: "/feed", label: "Feed" },
  { icon: <IoGameControllerOutline />, link: "/play", label: "Play" },
  { icon: <MdStorefront />, link: "/store", label: "Store" },
  { icon: <RiUserLine />, link: "/profile", label: "Profile" },
];

// Grouped
const coreNav = [
  { icon: <MdHome />, link: "/home", label: "Home" },
  { icon: <HiNewspaper />, link: "/feed", label: "Feed" },
  { icon: <IoGameControllerOutline />, link: "/play", label: "Play" },
  { icon: <MdStorefront />, link: "/store", label: "Store" },
];

const youNav = [
  { icon: <RiUserLine />, link: "/profile", label: "Profile" },
  { icon: <IoFlameOutline />, link: "/streaks", label: "Streaks" },
  { icon: <MdHistory />, link: "/history", label: "History" },
];

const socialNav = [
  { icon: <IoChatbubbleOutline />, link: "/chats", label: "Chats" },
  { icon: <HiOutlineUserGroup />, link: "/referrals", label: "Referrals" },
];

const bottomNav = [
  { icon: <IoSettingsOutline />, link: "/settings", label: "Settings" },
  { icon: <IoHelpCircleOutline />, link: "/help", label: "Help" },
  { icon: <IoLogOutOutline />, link: "/logout", label: "Logout" },
];

// ── Helpers ───────────────────────────────────────────────────────────────────
function formatCount(n: number) {
  return n >= 1000
    ? (n / 1000).toFixed(1).replace(".0", "") + "k"
    : n.toString();
}

function AvatarFallback() {
  return (
    <div
      className="w-full h-full flex items-center justify-center rounded-full"
      style={{
        background: "linear-gradient(135deg, #6C22D4 0%, #40008c 100%)",
      }}
    >
      <svg
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-3/4 h-3/4"
      >
        <circle cx="20" cy="14" r="7" fill="rgba(255,255,255,0.85)" />
        <path
          d="M4 38c0-8.837 7.163-16 16-16s16 7.163 16 16"
          fill="rgba(255,255,255,0.85)"
        />
      </svg>
    </div>
  );
}

function NotificationBell({ count }: { count: number }) {
  return (
    <button className="relative p-1">
      <FaRegBell className="text-base dark:text-white/60 text-black/60" />
      {count > 0 && (
        <span
          className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full text-[9px] font-bold text-white flex items-center justify-center"
          style={{
            background: "linear-gradient(135deg, #6C22D4 0%, #40008c 100%)",
          }}
        >
          {count > 9 ? "9+" : count}
        </span>
      )}
    </button>
  );
}

// ── Sidebar inner content (reused in both fixed sidebar + drawer) ─────────────
function SidebarContent({
  collapsed,
  onClose,
}: {
  collapsed: boolean;
  onClose?: () => void;
}) {
  const pathname = usePathname();
  const isActive = (link: string) => pathname === link;
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    // TODO: call /api/auth/logout + clear cookies + redirect
    setTimeout(() => setLoggingOut(false), 1000);
  };

  const navItemClass = (active: boolean, extra?: string) => `
    flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-150 w-full
    ${
      active
        ? "text-white shadow-md shadow-purple-900/30"
        : extra === "logout"
          ? "text-red-400 hover:bg-red-400/10"
          : "dark:text-white/50 text-black/45 hover:dark:bg-white/5 hover:bg-black/5 hover:dark:text-white hover:text-black"
    }
  `;

  const activeStyle = {
    background: "linear-gradient(135deg, #6C22D4 0%, #40008c 100%)",
  };

  const label = (text: string) =>
    !collapsed && (
      <p className="text-[9px] font-bold tracking-widest dark:text-white/25 text-black/30 px-3 pt-3 pb-1 uppercase">
        {text}
      </p>
    );

  const divider = (
    <div className="mx-4 my-1 border-t dark:border-white/5 border-black/5" />
  );

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Logo row */}
      <div className="flex items-center justify-between h-12 px-4 shrink-0">
        <Logo className="text-base " />
        {!collapsed && <NotificationBell count={dummyUser.notifications} />}
      </div>

      {/* Profile block — desktop / drawer only */}
      {!collapsed && (
        <div
          className="mx-3 mb-4 rounded-2xl dark:bg-white/4 bg-black/4
          border dark:border-white/5 border-black/5 p-4"
        >
          <div
            className="relative w-12 h-12 rounded-full mb-3
            ring-2 ring-[#6C22D4]/70 ring-offset-2 dark:ring-offset-[#0B1120] ring-offset-gray-50"
          >
            {dummyUser.avatar ? (
              <img
                src={dummyUser.avatar}
                alt="avatar"
                className="w-full h-full object-cover rounded-full"
              />
            ) : (
              <AvatarFallback />
            )}
            {dummyUser.isOnline && (
              <span
                className="absolute bottom-0.5 -right-0.5 z-10 w-3 h-3 rounded-full bg-emerald-400
                border-2 dark:border-[#0B1120] border-gray-50"
              />
            )}
          </div>
          <div className="flex items-center gap-2 mb-0.5 flex-wrap">
            <span className="font-bold text-xs dark:text-white text-[#0B1120]">
              {dummyUser.username}
            </span>
            <span
              className="text-[7px] font-bold tracking-widest px-1.5 py-0.5 rounded
              dark:bg-white/10 bg-black/8 dark:text-white/50 text-black/50"
            >
              {dummyUser.rank}
            </span>
          </div>
          <p className="text-[11px] font-bold text-amber-400 mb-3">
            {dummyUser.getkoin.toLocaleString()} GK
          </p>
          <div className="flex gap-4 pt-3 border-t dark:border-white/5 border-black/5">
            <div className="flex gap-1 items-center">
              <span className="text-xs font-bold dark:text-white text-[#0B1120]">
                {formatCount(dummyUser.followers)}
              </span>
              <span className="text-[10px] dark:text-white/40 text-black/40">
                Followers
              </span>
            </div>
            <div className="flex items-center gap-1">
              <span className="text-xs font-bold dark:text-white text-[#0B1120]">
                {formatCount(dummyUser.following)}
              </span>
              <span className="text-[10px] dark:text-white/40 text-black/40">
                Following
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Tablet: avatar only — click opens drawer */}
      {collapsed && (
        <div className="flex justify-center py-3 mb-2">
          <div
            className="relative w-9 h-9 rounded-full overflow-hidden ring-2 ring-[#6C22D4]/70 cursor-pointer"
            onClick={onClose}
          >
            {dummyUser.avatar ? (
              <img
                src={dummyUser.avatar}
                alt="avatar"
                className="w-full h-full object-cover"
              />
            ) : (
              <AvatarFallback />
            )}
            {dummyUser.isOnline && (
              <span
                className="absolute bottom-0 right-0 w-2 h-2 rounded-full bg-emerald-400
                border-2 dark:border-[#0B1120] border-gray-50"
              />
            )}
          </div>
        </div>
      )}

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto px-2 space-y-0.5 min-h-0 scrollbar-none ">
        {label("Menu")}
        {collapsed && divider}
        {coreNav.map((item, i) => (
          <Link
            key={i}
            href={item.link}
            onClick={onClose}
            className={navItemClass(isActive(item.link))}
            style={isActive(item.link) ? activeStyle : {}}
          >
            <span className="text-xs shrink-0">{item.icon}</span>
            {!collapsed && (
              <span className="text-xs font-medium">{item.label}</span>
            )}
          </Link>
        ))}

        {label("You")}
        {collapsed && divider}
        {youNav.map((item, i) => (
          <Link
            key={i}
            href={item.link}
            onClick={onClose}
            className={navItemClass(isActive(item.link))}
            style={isActive(item.link) ? activeStyle : {}}
          >
            <span className="text-xs shrink-0">{item.icon}</span>
            {!collapsed && (
              <span className="text-xs font-medium">{item.label}</span>
            )}
          </Link>
        ))}

        {label("Social")}
        {collapsed && divider}
        {socialNav.map((item, i) => (
          <div key={i} className="relative">
            <Link
              href={item.link}
              onClick={onClose}
              className={navItemClass(isActive(item.link))}
              style={isActive(item.link) ? activeStyle : {}}
            >
              <span className="text-xs shrink-0">{item.icon}</span>
              {!collapsed && (
                <span className="text-xs font-medium">{item.label}</span>
              )}
            </Link>
            {item.link === "/chats" && dummyUser.unread_chats > 0 && (
              <span
                className="absolute top-2 left-5 w-3 h-3 rounded-full text-[6px] font-bold text-white flex items-center justify-center pointer-events-none"
                style={{
                  background:
                    "linear-gradient(135deg, #6C22D4 0%, #40008c 100%)",
                }}
              >
                {dummyUser.unread_chats > 9 ? "9+" : dummyUser.unread_chats}
              </span>
            )}
          </div>
        ))}

        {/* Bottom: Settings, Help, Logout */}

        {bottomNav.map((item, i) => {
          const active = isActive(item.link);
          const isLogout = item.link === "/logout";
          return isLogout ? (
            <button
              key={i}
              onClick={handleLogout}
              disabled={loggingOut}
              className={`${navItemClass(false, "logout")}  disabled:opacity-40`}
            >
              <span className="text-base shrink-0 text-red-500">
                {item.icon}
              </span>
              {!collapsed && (
                <span className="text-xs font-medium">
                  {loggingOut ? "Logging out..." : item.label}
                </span>
              )}
            </button>
          ) : (
            <Link
              key={i}
              href={item.link}
              onClick={onClose}
              className={navItemClass(active)}
              style={active ? activeStyle : {}}
            >
              <span className="text-xs shrink-0">{item.icon}</span>
              {!collapsed && (
                <span className="text-xs font-medium">{item.label}</span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Divider */}
      <div className="mx-4 my-2 border-t dark:border-white/5 border-black/5" />

      {/* Premium CTA - always pinned at bottom */}
      {!collapsed && !dummyUser.is_premium && (
        <div
          className="mx-3 mb-3 mt-2 rounded-xl px-3 py-2.5 relative overflow-hidden shrink-0"
          style={{
            background: "linear-gradient(135deg, #6C22D4 0%, #40008c 100%)",
          }}
        >
          <FaCrown className="absolute -right-1 -top-1 text-4xl text-white/10" />
          <div className="flex items-center gap-2 mb-1.5">
            <FaCrown className="text-amber-400 text-xs shrink-0" />
            <p className="text-white font-black text-xs leading-tight">
              Unlock KAOWN Pro
            </p>
          </div>
          <p className="text-white/60 text-[9px] mb-2 leading-tight">
            Higher stakes. Bigger rewards. Zero limits.
          </p>
          <Link
            href="/premium"
            onClick={onClose}
            className="block text-center text-[10px] font-bold py-1.5 rounded-lg bg-white text-[#40008c] hover:bg-white/90 transition-all"
          >
            Upgrade Now
          </Link>
        </div>
      )}
    </div>
  );
}

// ── Main export ───────────────────────────────────────────────────────────────
export default function Navbar() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawerRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  // Close on outside click
  useEffect(() => {
    function handle(e: MouseEvent) {
      if (drawerRef.current && !drawerRef.current.contains(e.target as Node)) {
        setDrawerOpen(false);
      }
    }
    if (drawerOpen) document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, [drawerOpen]);

  // Close on route change
  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  const totalNotifications = dummyUser.notifications + dummyUser.unread_chats;

  return (
    <>
      {/* ── MOBILE HEADER ── */}
      <header
        className="sm:hidden fixed top-0 left-0 right-0 z-40 h-14
        dark:bg-[#0B1120]/95 bg-white/95 backdrop-blur-md
        border-b dark:border-white/5 border-black/5
        flex items-center justify-between px-4"
      >
        {/* Avatar — opens drawer */}
        <button
          onClick={() => setDrawerOpen(true)}
          className="relative w-9 h-9 rounded-full  ring-2 ring-[#6C22D4]/70 shrink-0"
        >
          {dummyUser.avatar ? (
            <img
              src={dummyUser.avatar}
              alt="avatar"
              className="w-full h-full object-cover"
            />
          ) : (
            <AvatarFallback />
          )}
          {dummyUser.isOnline && (
            <span
              className="absolute bottom-0 -right-0.5 w-3 h-3 rounded-full bg-emerald-400
              border-2 dark:border-[#0B1120] border-white"
            />
          )}
        </button>

        {/* Brand logo */}
        <Logo />

        {/* Notifications */}
        <NotificationBell count={totalNotifications} />
      </header>

      {/* ── SIDEBAR tablet (sm, icon-only) ── */}
      <div
        className="hidden sm:flex lg:hidden flex-col fixed left-0 top-0 h-screen z-40
        w-17 dark:bg-[#0B1120] bg-gray-50
        border-r dark:border-white/5 border-black/8 overflow-hidden"
      >
        <SidebarContent collapsed={true} onClose={() => setDrawerOpen(true)} />
      </div>

      {/* ── SIDEBAR desktop (lg, full) ── */}
      <div
        className="hidden lg:flex flex-col fixed left-0 top-0 h-screen z-40
        w-[256px] dark:bg-[#0B1120] bg-gray-50
        border-r dark:border-white/5 border-black/8 overflow-hidden"
      >
        <SidebarContent collapsed={false} />
      </div>

      {/* ── DRAWER — mobile + tablet ── */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
          <div
            ref={drawerRef}
            className="relative z-10 w-[256px] h-full dark:bg-[#0B1120] bg-gray-50 shadow-2xl
              animate-in slide-in-from-left duration-200"
          >
            <SidebarContent
              collapsed={false}
              onClose={() => setDrawerOpen(false)}
            />
          </div>
        </div>
      )}

      {/* ── FLOATING BOTTOM NAV — mobile only ── */}
      <nav
        className="sm:hidden fixed bottom-5 left-1/2 -translate-x-1/2 z-40
        flex items-center gap-0.5 px-2 py-1.5 rounded-2xl
        dark:bg-[#0f172a]/95 bg-white/95
        border dark:border-white/8 border-black/8
        shadow-xl shadow-black/30 backdrop-blur-xl"
      >
        {floatingNavbar.map((item, i) => {
          const active = pathname === item.link;
          const isPlay = item.link === "/play";
          if (isPlay)
            return (
              <Link
                key={i}
                href={item.link}
                className="relative -top-5 mx-1.5 w-14 h-14 rounded-2xl flex items-center justify-center
                text-white text-2xl shadow-lg shadow-purple-950/60 active:scale-95 transition-transform duration-150"
                style={{
                  background:
                    "linear-gradient(135deg, #6C22D4 0%, #40008c 100%)",
                }}
              >
                {item.icon}
              </Link>
            );
          return (
            <Link
              key={i}
              href={item.link}
              className={`flex flex-col items-center justify-center gap-0.5 w-[60px] h-12 rounded-xl
                transition-all duration-150 active:scale-95
                ${active ? "dark:text-white text-[#6C22D4]" : "dark:text-white/35 text-black/35"}`}
            >
              <span
                className={`text-xl transition-transform duration-150 ${active ? "scale-110" : ""}`}
              >
                {item.icon}
              </span>
              <span
                className={`text-[9px] font-semibold tracking-wider uppercase ${active ? "opacity-100" : "opacity-50"}`}
              >
                {item.label}
              </span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
