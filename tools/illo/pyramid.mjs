// Only the interactive version carries third-party marks. The download stands alone.
const projects = {
  independence: [['linux', 'Linux'], ['docker', 'Docker'], ['proxmox', 'Proxmox'], ['truenas', 'TrueNAS']],
  sovereignty: [['immich', 'Immich'], ['jellyfin', 'Jellyfin'], ['plex', 'Plex'], ['nextcloud', 'Nextcloud'], ['audiobookshelf', 'Audiobookshelf']],
  agency: [['home-assistant', 'Home Assistant'], ['esphome', 'ESPHome'], ['node-red', 'Node-RED'], ['mqtt', 'MQTT']],
};

export function illustratePyramid(svg) {
  const shelves = Object.entries(projects).map(([id, logos], i) => {
    const step = [126, 113, 130][i];
    const y = 349 - 94 * i;
    return `<g class="shelf" data-shelf="${id}" transform="translate(300 ${y})">
      <path stroke="currentColor" stroke-width="4" stroke-linecap="round" d="M-262 -2H262"/>
      ${logos.map(([file, name], index) => `<g transform="translate(${(index - (logos.length-1)/2) * step} 0)">
        <image href="/assets/projects/${file}.png" x="-33" y="-106" width="66" height="66"/>
        <text y="-14" font-size="${name.length > 10 ? 15 : 18}" font-weight="500">${name}</text>
      </g>`).join('')}
    </g>`;
  }).join('');
  return svg.replace(/<g data-tier="([a-z]+)">([\s\S]*?)<\/g>/g,
    '<a href="#$1" data-tier="$1">$2</a>')
    .replace('</svg>', shelves + '</svg>');
}

// A separate, explicit list keeps protocols, products and umbrella brands
// in the self-hosting diagram from automatically becoming FOSS credits.
const repositories = [
  ['linux', 'Linux kernel', 'torvalds/linux'],
  ['immich', 'Immich', 'immich-app/immich'],
  ['jellyfin', 'Jellyfin', 'jellyfin/jellyfin'],
  ['nextcloud', 'Nextcloud Server', 'nextcloud/server'],
  ['audiobookshelf', 'Audiobookshelf', 'advplyr/audiobookshelf'],
  ['home-assistant', 'Home Assistant Core', 'home-assistant/core'],
  ['esphome', 'ESPHome', 'esphome/esphome'],
  ['node-red', 'Node-RED', 'node-red/node-red'],
];

export function projectStrip() {
  return repositories.map(([file, name, repo]) =>
    `<a href="https://github.com/${repo}"><img src="/assets/projects/${file}.png" loading="lazy" width="38" height="38" alt="">${name}</a>`).join('');
}
