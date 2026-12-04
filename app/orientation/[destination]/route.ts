import { NextResponse } from "next/server";
import {
  HOME_ORIENTATION_COOKIE,
  HOME_ORIENTATION_DOORS,
  HOME_ORIENTATION_MAX_AGE,
} from "@/features/home/home-orientation-storage";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ destination: string }> }
) {
  const { destination } = await params;
  const headers = { "Cache-Control": "private, no-store" };
  if (!HOME_ORIENTATION_DOORS.some((door) => door.destination === destination)) {
    return new Response(null, { status: 404, headers });
  }

  const response = new NextResponse(null, {
    status: 303,
    headers: { ...headers, Location: `/${destination}` },
  });
  response.cookies.set(HOME_ORIENTATION_COOKIE, "1", {
    path: "/",
    maxAge: HOME_ORIENTATION_MAX_AGE,
    sameSite: "lax",
  });
  return response;
}
