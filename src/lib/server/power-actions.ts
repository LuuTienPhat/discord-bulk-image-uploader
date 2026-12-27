import { spawn } from "child_process";
import { PostUploadAction } from "@/lib/types";

export type ExecutablePowerAction = Exclude<PostUploadAction, "none">;

export interface SystemCommandSpec {
  command: string;
  args: string[];
}

export function getWindowsPowerCommand(
  action: ExecutablePowerAction,
): SystemCommandSpec {
  switch (action) {
    case "shutdown":
      return {
        command: "shutdown",
        args: ["/s", "/t", "0"],
      };
    case "hibernate":
      return {
        command: "shutdown",
        args: ["/h"],
      };
    case "sleep":
      return {
        command: "powershell.exe",
        args: [
          "-NoProfile",
          "-NonInteractive",
          "-Command",
          "Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.Application]::SetSuspendState('Suspend', $false, $false)",
        ],
      };
  }
}

export async function executeWindowsPowerAction(
  action: ExecutablePowerAction,
): Promise<void> {
  if (process.platform !== "win32") {
    throw new Error(
      `Power action "${action}" is currently only supported on Windows.`,
    );
  }

  const spec = getWindowsPowerCommand(action);
  await new Promise<void>((resolve, reject) => {
    const child = spawn(spec.command, spec.args, {
      stdio: "ignore",
      windowsHide: true,
    });
    child.on("error", (err) => reject(err));
    child.on("exit", (code) => {
      if (code === 0 || code === null) {
        resolve();
      } else {
        reject(
          new Error(
            `System command "${spec.command} ${spec.args.join(" ")}" exited with code ${code}.`,
          ),
        );
      }
    });
  });
}
