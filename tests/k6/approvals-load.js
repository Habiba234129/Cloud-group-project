import http from 'k6/http'; import { check, sleep } from 'k6';
export const options = { stages: [{ duration: '20s', target: 10 }, { duration: '40s', target: 30 }, { duration: '10s', target: 0 }],
  thresholds: { http_req_duration: ['p(95)<800'], http_req_failed: ['rate<0.05'] } };
const API = __ENV.API_URL; const TOKEN = __ENV.TOKEN;   // finance test token, never committed
export default function () {
  const r = http.get(`${API}/api/approvals`, { headers: { Authorization: `Bearer ${TOKEN}` } });
  check(r, { '200': x => x.status === 200 }); sleep(1);
}
