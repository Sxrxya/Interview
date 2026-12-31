import { createApp } from './app.ts';
import { loadEnvFile, readConfig } from './config.ts';

loadEnvFile();
const config = readConfig();

createApp(config).listen(config.port, (error?: Error) => {
  if (error) throw error;
  console.log(`VOLTARE Roulette API on http://localhost:${config.port}`);
  if (config.missingTeable.length) console.warn(`Teable is not connected. Set: ${config.missingTeable.join(', ')}`);
});
