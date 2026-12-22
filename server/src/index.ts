import app from './app';
import { seedDemoCitizen } from './store/demoCitizen';
import { seedReports } from './store/reports';

seedReports(); // 시연용 샘플 제보 4건 (테스트에는 들어가지 않음)
seedDemoCitizen(); // 시연용 주민 계정 + 그 계정의 제보 3건

const port = process.env.PORT || 3001;

app.listen(port, () => {
  console.log(`bunrion-server listening on port ${port}`);
});
