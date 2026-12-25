// Talking to GitHub for Settings. Every save is one commit on the site's branch, made with the
// fine-grained token kept in this browser. GitHub then builds the site again (about a minute).

export function github({ repo, token, branch = 'main' }) {
	const base = 'https://api.github.com/repos/' + repo;
	const enc = (p) => p.split('/').map(encodeURIComponent).join('/');

	async function api(method, url, body, raw) {
		let r;
		try {
			r = await fetch(base + url, {
				method,
				cache: 'no-store',
				headers: {
					Authorization: 'Bearer ' + token,
					Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json',
					'X-GitHub-Api-Version': '2022-11-28',
					...(body ? { 'Content-Type': 'application/json' } : {}),
				},
				body: body ? JSON.stringify(body) : undefined,
			});
		} catch {
			throw Object.assign(new Error('network'), { status: 0 });
		}
		if (!r.ok) throw Object.assign(new Error('GitHub ' + r.status), { status: r.status });
		return raw ? r.text() : r.json();
	}

	// the commit at the tip of the branch, and its tree: kept from the last read or save, so a save
	// usually takes three calls (tree, commit, move the branch) instead of five
	let head = null;
	async function freshHead() {
		const ref = await api('GET', '/git/ref/heads/' + enc(branch));
		const commit = await api('GET', '/git/commits/' + ref.object.sha);
		head = { commit: ref.object.sha, tree: commit.tree.sha };
		return head;
	}

	return {
		// the repo's main branch, if this token may write to it
		async check() {
			const r = await api('GET', '');
			if (r.permissions && !r.permissions.push) throw Object.assign(new Error('read only'), { status: 403 });
			return r.default_branch;
		},
		// every file on the branch, with the mark GitHub gives its content. Two calls: the branch's tip, then
		// its whole tree (GitHub takes the commit itself where a tree is asked for)
		async files() {
			const ref = await api('GET', '/git/ref/heads/' + enc(branch));
			const tree = await api('GET', '/git/trees/' + ref.object.sha + '?recursive=1');
			head = { commit: ref.object.sha, tree: tree.sha };
			return tree.tree.filter((t) => t.type === 'blob').map((t) => ({ path: t.path, sha: t.sha }));
		},
		read: (sha) => api('GET', '/git/blobs/' + sha, null, true),
		// changes: [{ path, content }] for text, [{ path, base64 }] for a picture, [{ path, remove: true }] to delete
		async commit(message, changes) {
			// pictures go up first, all at once; text goes inside the tree itself
			const tree = await Promise.all(
				changes.map(async (c) => {
					if (c.remove) return { path: c.path, mode: '100644', type: 'blob', sha: null };
					if (c.base64) {
						const blob = await api('POST', '/git/blobs', { content: c.base64, encoding: 'base64' });
						return { path: c.path, mode: '100644', type: 'blob', sha: blob.sha };
					}
					return { path: c.path, mode: '100644', type: 'blob', content: c.content };
				})
			);
			for (let attempt = 0; ; attempt++) {
				const at = head && attempt === 0 ? head : await freshHead();
				try {
					const made = await api('POST', '/git/trees', { base_tree: at.tree, tree });
					const commit = await api('POST', '/git/commits', { message, tree: made.sha, parents: [at.commit] });
					// not forced: if the branch moved on (a save from another device), GitHub refuses, and the
					// change is made again on top of the newer tip, so nothing of either is lost
					await api('PATCH', '/git/refs/heads/' + enc(branch), { sha: commit.sha, force: false });
					head = { commit: commit.sha, tree: made.sha };
					return { sha: commit.sha, date: commit.committer && commit.committer.date };
				} catch (e) {
					if (attempt < 2 && (e.status === 409 || e.status === 422)) continue;
					throw e;
				}
			}
		},
	};
}

export function why(e) {
	if (e && e.status === 401) return 'GitHub did not accept the token. It may have expired. Sign out and sign in with a new one.';
	if (e && (e.status === 403 || e.status === 404)) return 'The token cannot change this repo. Check that it covers the repo and that Contents is set to Read and write.';
	if (e && e.status === 0) return 'GitHub could not be reached. Nothing was lost. Try again in a moment.';
	return 'That did not work (' + ((e && (e.status || e.message)) || 'unknown') + '). Nothing was lost.';
}
