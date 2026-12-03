import api from '../../store/api';

export const getStats = () => api.get('/admin/stats/').then((r) => r.data);
export const getList = (kind, params) => api.get(`/admin/${kind}/`, { params }).then((r) => r.data);
export const runAction = (kind, id, action) => api.post(`/admin/${kind}/${id}/action/`, { action }).then((r) => r.data);

// The export endpoint needs the JWT header, so fetch as a blob and save it instead of using a plain link.
export async function downloadReport(report, fmt) {
  let res;
  try {
    res = await api.get('/admin/export/', { params: { report, fmt }, responseType: 'blob' });
  } catch (e) {
    // error bodies also arrive as a Blob, so read the server's message out of it
    let msg;
    try { msg = JSON.parse(await e.response.data.text()).detail; } catch { /* no JSON body */ }
    throw new Error(msg || (e.response ? `Server error ${e.response.status}` : 'Cannot reach the server'));
  }
  const url = URL.createObjectURL(res.data);
  const a = Object.assign(document.createElement('a'), { href: url, download: `matchwork_${report}.${fmt}` });
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
export const fdate = (d) =>
  d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
export const errMsg = (e, fallback = 'Something went wrong') => e?.response?.data?.detail || fallback;
