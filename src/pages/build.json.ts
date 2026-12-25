// /build.json: which commit this copy of the site was built from, and when that commit was made.
// After Publish, Settings reads it every few seconds to say when the change is live.
import { execSync } from 'node:child_process';

export function GET() {
	let date: string | null = null;
	try {
		date = new Date(execSync('git log -1 --format=%cI', { encoding: 'utf8' }).trim()).toISOString();
	} catch {
		// no Git here: Settings then waits for the commit itself
	}
	return new Response(JSON.stringify({ commit: process.env.GITHUB_SHA || 'local', date }), {
		headers: { 'Content-Type': 'application/json' },
	});
}
