const fs = require('fs');
const path = require('path');

const USERNAME = process.env.GH_USERNAME || process.env.GITHUB_REPOSITORY_OWNER || 'With-ALIF';

const README_PATH = path.join(__dirname, '..', 'README.md');
const START_MARKER = '<!-- START_UPDATE -->';
const END_MARKER = '<!-- END_UPDATE -->';

function run() {
  console.log(`[+] Updating README for user: ${USERNAME}`);

  try {
    let dynamicContent = `\n<!-- START_UPDATE -->\n`;

    dynamicContent += `\n## GitHub Stats\n\n`;
    dynamicContent += `<p align="center">\n`;
    dynamicContent += `  <a href="https://github.com/${USERNAME}">\n`;
    dynamicContent += `    <img src="https://github-readme-stats.vercel.app/api?username=${USERNAME}&show_icons=true&theme=github_dark&hide_border=false&border_radius=8&custom_title=ALIF's%20GitHub%20Stats" alt="ALIF's GitHub Stats" width="49%" />\n`;
    dynamicContent += `  </a>\n`;
    dynamicContent += `</p>\n\n`;
    dynamicContent += `<p align="center">\n`;
    dynamicContent += `  <a href="https://github.com/${USERNAME}">\n`;
    dynamicContent += `    <img src="https://streak-stats.demolab.com/?user=${USERNAME}&theme=github_dark&hide_border=false&border_radius=8" alt="GitHub Streak" width="49%" />\n`;
    dynamicContent += `  </a>\n`;
    dynamicContent += `</p>\n\n`;

    dynamicContent += `<p align="center">\n`;
    dynamicContent += `  <a href="https://github.com/${USERNAME}">\n`;
    dynamicContent += `    <img src="assets/all-time-languages.svg" alt="Most Used Languages" width="55%" />\n`;
    dynamicContent += `  </a>\n`;
    dynamicContent += `</p>\n\n`;

    dynamicContent += `## Activity Graph\n\n`;
    dynamicContent += `<p align="center">\n`;
    dynamicContent += `  <a href="https://github.com/${USERNAME}">\n`;
    dynamicContent += `    <img src="https://github-readme-activity-graph-delta.vercel.app/graph?username=${USERNAME}&bg_color=0d1117&color=00ff41&line=2ea043&point=00ff41&area=true&area_color=00ff41&hide_border=true&custom_title=ALIF's%20Contribution%20Graph&title_color=00ff41" alt="Activity Graph" width="100%" />\n`;
    dynamicContent += `  </a>\n`;
    dynamicContent += `</p>\n\n`;

    dynamicContent += `<!-- END_UPDATE -->`;

    if (!fs.existsSync(README_PATH)) {
      console.warn(`[!] README.md not found at ${README_PATH}.`);
      return;
    }

    const currentReadme = fs.readFileSync(README_PATH, 'utf-8');

    let updatedReadme = '';
    const startIndex = currentReadme.indexOf(START_MARKER);
    const endIndex = currentReadme.indexOf(END_MARKER);

    if (startIndex !== -1 && endIndex !== -1 && endIndex >= startIndex) {
      const beforeContent = currentReadme.substring(0, startIndex);
      const afterContent = currentReadme.substring(endIndex + END_MARKER.length);
      updatedReadme = beforeContent + dynamicContent.trim() + afterContent;
    } else {
      console.log(`[!] Markers not found. Appending dynamic section at the end.`);
      updatedReadme = currentReadme.trim() + `\n\n` + dynamicContent.trim() + `\n`;
    }

    fs.writeFileSync(README_PATH, updatedReadme, 'utf-8');
    console.log(`[✓] README.md dynamic section updated successfully!`);
  } catch (error) {
    console.error(`[X] Error updating README:`, error.message);
    process.exit(1);
  }
}

run();
