// Compiles the C engine with gcc. Run with: npm run build
const { execFileSync } = require("child_process");
const path = require("path");

const output = process.platform === "win32" ? "SmartEnergy.exe" : "SmartEnergy";

try {
    execFileSync("gcc", ["-Wall", "-Wextra", "-O2", "SmartEnergy.c", "-o", output], {
        cwd: path.resolve(__dirname),
        stdio: "inherit",
    });
    console.log(`Built engine/${output}`);
} catch (error) {
    console.error(error.code === "ENOENT" ? "gcc was not found. Install GCC (on Windows, MinGW-w64)." : "The build failed.");
    process.exit(1);
}
