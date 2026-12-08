const username = "shrimech";
const response = await fetch(
  `https://github-contributions-api.jogruber.de/v4/${username}?y=last`,
);

if (!response.ok) {
  throw new Error(`Contribution API returned HTTP ${response.status}`);
}

const data = await response.json();
const contributions = data.contributions
  .filter((day) => day.date <= new Date().toISOString().slice(0, 10))
  .sort((a, b) => a.date.localeCompare(b.date));

if (contributions.length === 0) {
  throw new Error("No contribution data was returned.");
}

const byDate = new Map(contributions.map((day) => [day.date, day]));
const start = new Date(`${contributions[0].date}T00:00:00Z`);
const end = new Date(`${contributions.at(-1).date}T00:00:00Z`);
start.setUTCDate(start.getUTCDate() - start.getUTCDay());
end.setUTCDate(end.getUTCDate() + 6 - end.getUTCDay());

const colors = ["#202a24", "#0e4429", "#006d32", "#26a641", "#39d353"];
const polygons = [];

for (let week = 0, weekStart = new Date(start); weekStart <= end; week++, weekStart.setUTCDate(weekStart.getUTCDate() + 7)) {
  for (let day = 0; day < 7; day++) {
    const date = new Date(weekStart);
    date.setUTCDate(date.getUTCDate() + day);
    const key = date.toISOString().slice(0, 10);
    const contribution = byDate.get(key) ?? { count: 0, level: 0 };
    const x = 80 + (week - day) * 10;
    const y = 60 + (week + day) * 5;
    const size = 8;
    const height = contribution.count ? 5 + contribution.level * 6 : 0;
    const top = `${x},${y - height} ${x + size},${y + size / 2 - height} ${x},${y + size - height} ${x - size},${y + size / 2 - height}`;
    const label = `${contribution.count} contributions on ${key}`;

    if (height) {
      polygons.push(
        `<polygon points="${x - size},${y + size / 2 - height} ${x},${y + size - height} ${x},${y + size} ${x - size},${y + size / 2}" fill="#173924"/>`,
        `<polygon points="${x},${y + size - height} ${x + size},${y + size / 2 - height} ${x + size},${y + size / 2} ${x},${y + size}" fill="#0b3020"/>`,
      );
    }

    polygons.push(
      `<polygon points="${top}" fill="${colors[Math.min(contribution.level, 4)]}" stroke="#0d1117"><title>${label}</title></polygon>`,
    );
  }
}

const total = contributions.reduce((sum, day) => sum + day.count, 0);
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 760 420">
<rect width="100%" height="100%" rx="18" fill="#0d1117"/>
<text x="32" y="38" fill="#e6edf3" font-family="sans-serif" font-size="18">${username}'s contribution skyline</text>
<text x="32" y="62" fill="#8b949e" font-family="sans-serif" font-size="13">${total.toLocaleString()} contributions in the last year</text>
${polygons.join("\n")}
<text x="32" y="400" fill="#8b949e" font-family="sans-serif" font-size="12">github.com/${username}</text>
</svg>`;

await import("node:fs/promises").then(({ writeFile }) =>
  writeFile("shrimech-contribution-skyline.svg", svg),
);