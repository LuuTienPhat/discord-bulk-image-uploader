import { NextRequest, NextResponse } from "next/server";
import pkg from "../../../../../package.json";
import { assertLocalhostRequest } from "@/lib/server/api-guard";
import { isGlobalMockMode } from "@/lib/server/runtime";
import {
  isNewerVersion,
  normalizeVersionTag,
} from "@/lib/server/semver-compare";
import { AppUpdateState } from "@/lib/types";

const RELEASES_API_URL =
  "https://api.github.com/repos/LuuTienPhat/discord-bulk-image-uploader/releases/latest";
const RELEASES_PAGE_URL =
  "https://github.com/LuuTienPhat/discord-bulk-image-uploader/releases";

export async function GET(request: NextRequest) {
  const blocked = assertLocalhostRequest(request);
  if (blocked) return blocked;

  const currentVersion = pkg.version;
  const now = new Date().toISOString();

  // Deterministic offline response in global mock / E2E mode
  if (isGlobalMockMode()) {
    const simulate = request.nextUrl.searchParams.get("simulate");
    if (simulate === "available") {
      const simulated: AppUpdateState = {
        status: "available",
        currentVersion,
        latestVersion: "9.9.9",
        releaseUrl: `${RELEASES_PAGE_URL}/tag/v9.9.9`,
        releaseNotes: "Simulated new release for automated verification.",
        percent: 0,
        bytesPerSecond: 0,
        transferred: 0,
        total: 0,
        canAutoInstall: false,
        checkedAt: now,
      };
      return NextResponse.json(simulated);
    }

    const upToDate: AppUpdateState = {
      status: "not-available",
      currentVersion,
      latestVersion: currentVersion,
      releaseUrl: RELEASES_PAGE_URL,
      percent: 0,
      bytesPerSecond: 0,
      transferred: 0,
      total: 0,
      canAutoInstall: false,
      checkedAt: now,
    };
    return NextResponse.json(upToDate);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(RELEASES_API_URL, {
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": `Discord-Bulk-Image-Uploader/${currentVersion}`,
      },
      cache: "no-store",
      signal: controller.signal,
    });

    if (res.status === 404) {
      const noRelease: AppUpdateState = {
        status: "not-available",
        currentVersion,
        latestVersion: currentVersion,
        releaseUrl: RELEASES_PAGE_URL,
        percent: 0,
        bytesPerSecond: 0,
        transferred: 0,
        total: 0,
        canAutoInstall: false,
        checkedAt: now,
      };
      return NextResponse.json(noRelease);
    }

    if (!res.ok) {
      throw new Error(`GitHub API HTTP ${res.status}`);
    }

    const data = (await res.json()) as {
      tag_name?: string;
      html_url?: string;
      body?: string;
    };
    const tag = data.tag_name ?? "";
    const latestVersion = normalizeVersionTag(tag) || currentVersion;
    const hasUpdate = Boolean(tag) && isNewerVersion(currentVersion, tag);

    const state: AppUpdateState = {
      status: hasUpdate ? "available" : "not-available",
      currentVersion,
      latestVersion,
      releaseUrl: data.html_url || RELEASES_PAGE_URL,
      releaseNotes: data.body ? data.body.slice(0, 1200) : null,
      percent: 0,
      bytesPerSecond: 0,
      transferred: 0,
      total: 0,
      canAutoInstall: false,
      checkedAt: now,
    };
    return NextResponse.json(state);
  } catch (err) {
    const errState: AppUpdateState = {
      status: "error",
      currentVersion,
      latestVersion: null,
      releaseUrl: RELEASES_PAGE_URL,
      percent: 0,
      bytesPerSecond: 0,
      transferred: 0,
      total: 0,
      canAutoInstall: false,
      checkedAt: now,
      error:
        err instanceof Error
          ? err.message
          : "Unable to connect to GitHub to check for updates.",
    };
    return NextResponse.json(errState);
  } finally {
    clearTimeout(timeout);
  }
}
