// The page, its scripts and its map files are made for each other. But a browser may keep a file for ten minutes
// after a visit, or longer in a tab it brings back, and then old ones could end up beside new ones. So the
// addresses of these files carry the version they belong to, which tools/build.js puts into index.html. And a
// page that finds a newer version out there loads again.
export const VERSION = new URL(import.meta.url).search; // '?v=' and ten letters and digits, or nothing in the tests

const CHECK_AGAIN_MS = 60_000;
const DONE_KEY = 'isobar.updatedTo';

// Resolves to whether it's loading the page again. It does so only once for each version, in case that one
// can't be had yet, and not at all if it couldn't remember that. Someone in the middle of something isn't
// disturbed, and gets the newer version later.
export async function updateIfOld({
  isBusy = () => false, version = VERSION,
  fetchImpl = (...request) => fetch(...request), storage = () => sessionStorage, reload = () => location.reload(),
} = {}) {
  if (!version) return false;
  try {
    const response = await fetchImpl(new URL('../dist/version.txt', import.meta.url), { cache: 'no-store' });
    const latest = (await response.text()).trim();
    if (!response.ok || !/^\w{10}$/.test(latest) || version === `?v=${latest}` || isBusy()) return false;
    if (storage().getItem(DONE_KEY) === latest) return false;
    storage().setItem(DONE_KEY, latest);
  } catch {
    return false; // no connection, or no storage: the page goes on as it is
  }
  reload();
  return true;
}

// Checks when the page opens, and when someone comes back to it.
export function stayUpToDate(isBusy) {
  let checkedAt = Date.now();
  updateIfOld({ isBusy });
  const checkAgain = () => {
    if (document.hidden || Date.now() - checkedAt < CHECK_AGAIN_MS) return;
    checkedAt = Date.now();
    updateIfOld({ isBusy });
  };
  document.addEventListener('visibilitychange', checkAgain);
  window.addEventListener('focus', checkAgain);
}
