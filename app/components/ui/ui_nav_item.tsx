"use client";
import Link from "next/link";
import { useSession, signIn, signOut } from "external/external_next_auth_client";
import { GradientHoverText } from "./ui_gradient_hover_text";

export function NavLinkItem({ name, href }: { name: string, href: string }) {
  return (
    <Link href={href} className="inline-block flex align-middle relative py-1 px-2 m-1">
      <GradientHoverText>{name}</GradientHoverText>
    </Link>
  );
}

export function NavActionButton({ children, onClick }: { children: React.ReactNode, onClick: () => void }) {
  return (
    <button onClick={onClick} className="inline-block flex align-middle relative py-1 px-2 m-1">
      <GradientHoverText>{children}</GradientHoverText>
    </button>
  );
}

export function NavbarAuth() {
  const { data: session } = useSession();
  return (
    <div className="ml-auto">
      {session ? (
        <NavActionButton onClick={() => signOut()}>logout</NavActionButton>
      ) : (
        <NavActionButton onClick={() => signIn()}>login</NavActionButton>
      )}
    </div>
  );
}
