import { readProjectConfig, configureProject, verifyTarget } from './project-config.mjs';
const config = readProjectConfig();
configureProject(config);
verifyTarget(config);
