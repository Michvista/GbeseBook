import Link from "next/link";

export default function NotFound() {
  return <main className="not-found-page"><span>404</span><h1>This page tear commot.</h1><p>The link no correct, or the page no dey this book again.</p><Link className="ink-button" href="/book">Back to who owe me</Link></main>;
}
