import type { ReactNode } from "react";
import { BookNav } from "@/components/book-nav";
import { BookAuthGate } from "@/components/book-auth-gate";
import { GuideCharacter } from "@/components/guide-character";

export default function BookLayout({ children }: { children: ReactNode }) {
  return <BookAuthGate><><BookNav /><div className="book-app"><main id="main-content" className="book-main">{children}</main></div><GuideCharacter /></></BookAuthGate>;
}
