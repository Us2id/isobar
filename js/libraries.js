// The map libraries in vendor/. Each is a plain script that the page adds when it's needed, so a visitor on
// the globe never waits for the flat map's.
const vendor = (path) => new URL(`../vendor/${path}`, import.meta.url).href;

function add(tag, properties) {
  return new Promise((resolve, reject) => {
    const element = Object.assign(document.createElement(tag), properties);
    element.addEventListener('load', resolve, { once: true });
    element.addEventListener('error', () => {
      element.remove();
      reject(new Error(`${properties.src ?? properties.href} didn't load`));
    }, { once: true });
    // Styles go first, because the site's own adjust them and have to come after.
    if (tag === 'link') document.head.prepend(element);
    else document.head.append(element);
  });
}

// `async: false` keeps the order they're added in, while they download side by side.
const script = (path) => add('script', { src: vendor(path), async: false });

const once = (load) => {
  let loading = null;
  return () => {
    loading ??= load().catch((error) => {
      loading = null;
      throw error;
    });
    return loading;
  };
};

export const loadMapLibre = once(() => script('maplibre-gl/maplibre-gl.js'));

export const loadLeaflet = once(() => Promise.all([
  add('link', { rel: 'stylesheet', href: vendor('leaflet/leaflet.css') }),
  loadMapLibre(),
  script('leaflet/leaflet.js'),
  script('maplibre-gl-leaflet/leaflet-maplibre-gl.js'),
  script('leaflet-velocity/leaflet-velocity.min.js'),
]));
