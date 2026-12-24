import { describe, expect, it } from "vitest";
import { getWindowsPowerCommand } from "@/lib/server/power-actions";

describe("power-actions", () => {
  it("builds the exact Windows shutdown command", () => {
    expect(getWindowsPowerCommand("shutdown")).toEqual({
      command: "shutdown",
      args: ["/s", "/t", "0"],
    });
  });

  it("builds the exact Windows hibernate command", () => {
    expect(getWindowsPowerCommand("hibernate")).toEqual({
      command: "shutdown",
      args: ["/h"],
    });
  });

  it("builds the safe PowerShell SetSuspendState sleep command", () => {
    const cmd = getWindowsPowerCommand("sleep");
    expect(cmd.command.toLowerCase()).toContain("powershell");
    expect(cmd.args.join(" ")).toContain("SetSuspendState('Suspend'");
  });
});
