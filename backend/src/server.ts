import app from './app';
import connectDB from './config/db';
import { startWorker } from './services/job.service';
import { initJobs } from './jobs';
import http from 'http';
import { initRealtime } from './services/realtime.service';

const PORT = process.env.PORT || 5000;
const server = http.createServer(app);
initRealtime(server);

connectDB().then(() => {
  initJobs();
  startWorker();

  server.listen(PORT, () => {
    console.log(`Server is running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
  });
});
