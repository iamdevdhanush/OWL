"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function LaunchAliasPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/");
  }, [router]);

  return (
    <div className="min-h-screen bg-[#141213] text-[#F4F0EB] flex items-center justify-center px-6">
      <meta httpEquiv="refresh" content="0;url=/" />
      <div className="text-center space-y-3 font-mono text-[13px]">
        <p className="text-[#A89FA5]">Redirecting to OWL homepage...</p>
        <Link href="/" className="inline-block underline text-[#B98B99]">
          Continue to OWL →
        </Link>
      </div>
    </div>
  );
}
