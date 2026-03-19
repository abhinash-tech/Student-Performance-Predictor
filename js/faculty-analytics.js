/**
 * js/faculty-analytics.js
 * ─────────────────────────────────────────────────────────────
 * Dynamically fetches and renders Chart.js visualizations for the 
 * Class Analytics tab of the Faculty Dashboard.
 */

let charts = {}; // Store charts to destroy/re-render

async function fetchFacultyAnalytics() {
  try {
    const res = await API.get('/faculty/analytics');
    if (!res || !res.ok) {
      API.toast(res?.error || 'Failed to fetch analytics', 'error');
      return;
    }

    renderRiskPieChart(res.riskDist);
    renderSubjectBarChart(res.subjectAvg);
    renderAttendanceDoughnut(res.attStats);
    renderMidTrendsLineChart(res.midTrends);
    populateTables(res.topPerformers, res.lowAttendance);
    renderWeakSubjectAlert(res.subjectAvg);
    renderHeatmap(res.heatmap);

  } catch (err) {
    console.error('Analytics Fetch Error:', err);
    API.toast('Network error loading analytics', 'error');
  }
}

// Ensure charts are destroyed before re-drawing to prevent hover glitching
function safeDrawChart(id, config) {
  const ctx = document.getElementById(id);
  if (!ctx) return;
  if (charts[id]) charts[id].destroy();
  charts[id] = new Chart(ctx, config);
}

// ── 1. Risk Distribution (Pie) ─────────────────────────────────
function renderRiskPieChart(data) {
  if (!data || data.length === 0) return;
  const labels = data.map(d => d.label);
  const counts = data.map(d => d.count);
  
  // Custom colors matching Risk tiers
  const bgColors = labels.map(l => {
    if (l === 'High Risk') return '#ef4444'; // Red
    if (l === 'Medium Risk') return '#f59e0b'; // Yellow
    if (l === 'Low Risk') return '#22c55e'; // Green
    return '#9ca3af'; 
  });

  safeDrawChart('riskPieChart', {
    type: 'pie',
    data: {
      labels,
      datasets: [{
        data: counts,
        backgroundColor: bgColors,
        borderWidth: 2,
        borderColor: '#ffffff'
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { position: 'bottom' } }
    }
  });
}

// ── 2. Subject Performance (Bar) ───────────────────────────────
function renderSubjectBarChart(data) {
  if (!data || data.length === 0) return;
  const labels = data.map(d => d.name);
  const scores = data.map(d => d.avg_marks);

  safeDrawChart('subjectBarChart', {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'Average Marks',
        data: scores,
        backgroundColor: '#3b82f6',
        borderRadius: 4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        y: { beginAtZero: true, max: 100 }
      }
    }
  });
}

// ── 3. Attendance Analytics (Stacked/Doughnut) ─────────────────
function renderAttendanceDoughnut(stats) {
  if (!stats) return;

  safeDrawChart('attendanceDoughnutChart', {
    type: 'doughnut',
    data: {
      labels: ['Below 75%', '75% - 85%', 'Above 85%'],
      datasets: [{
        data: [
          stats.below_75 || 0, 
          Math.max(0, 70 - (stats.below_75 + stats.above_85)), // Assuming 70 approx total class
          stats.above_85 || 0
        ],
        backgroundColor: ['#ef4444', '#f59e0b', '#22c55e'],
        borderWidth: 2
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { 
        legend: { position: 'bottom' },
        title: { display: true, text: `Class Average: ${stats.class_avg}%` }
      },
      cutout: '70%'
    }
  });
}

// ── 4. MID Trends (Line) ───────────────────────────────────────
function renderMidTrendsLineChart(trends) {
  if (!trends) return;

  safeDrawChart('midTrendChart', {
    type: 'line',
    data: {
      labels: ['MID-1 Average', 'MID-2 Average'],
      datasets: [{
        label: 'Class Performance Trend',
        data: [trends.avg_mid1, trends.avg_mid2],
        borderColor: '#8b5cf6',
        backgroundColor: 'rgba(139, 92, 246, 0.2)',
        pointBackgroundColor: '#8b5cf6',
        borderWidth: 3,
        fill: true,
        tension: 0.3
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: { beginAtZero: true, max: 20 }
      }
    }
  });
}

// ── 5. Weak Subject Alert Banner ───────────────────────────────
function renderWeakSubjectAlert(data) {
  const alertEl = document.getElementById('analytics-weak-subject-alert');
  if (!alertEl || !data || data.length === 0) return;

  // Find lowest scoring subject
  const weakest = data.reduce((min, curr) => (curr.avg_marks < min.avg_marks ? curr : min), data[0]);
  
  alertEl.style.display = 'flex';
  alertEl.querySelector('span').textContent = `The subject with the lowest class average is ${weakest.name} with an average score of ${weakest.avg_marks}.`;
}

// ── 6. Table Generators ────────────────────────────────────────
function populateTables(topPerformers, lowAttendance) {
  const topTb = document.getElementById('topPerformersBody');
  const lowTb = document.getElementById('lowAttendanceBody');

  if (topTb) {
    if (!topPerformers || topPerformers.length === 0) {
      topTb.innerHTML = `<tr><td colspan="4" style="text-align:center;color:var(--text-muted);">No data available</td></tr>`;
    } else {
      topTb.innerHTML = topPerformers.map((p, idx) => `
        <tr>
          <td><strong>#${idx + 1}</strong></td>
          <td>${p.name}</td>
          <td><code>${p.roll_number}</code></td>
          <td style="font-weight:bold; color:var(--primary);">${p.avg_score}</td>
        </tr>
      `).join('');
    }
  }

  if (lowTb) {
    if (!lowAttendance || lowAttendance.length === 0) {
      lowTb.innerHTML = `<tr><td colspan="4" style="text-align:center;color:var(--text-muted);">No low attendance alerts!</td></tr>`;
    } else {
      lowTb.innerHTML = lowAttendance.map(a => `
        <tr>
          <td><code>${a.roll_number}</code></td>
          <td>${a.name}</td>
          <td style="color:#ef4444; font-weight:bold;">${a.attendance_pct}%</td>
          <td><button class="btn btn-outline-dark btn-sm" onclick="API.toast('Search roll number to view profile', 'info')">View</button></td>
        </tr>
      `).join('');
    }
  }
}

// ── 7. Heatmap Generation ──────────────────────────────────────
function renderHeatmap(data) {
  const head = document.getElementById('heatmapHeaders');
  const body = document.getElementById('heatmapBody');
  if (!head || !body || !data || data.length === 0) return;

  // Extract unique subjects and students safely to build a matrix constraint
  const subjects = [...new Set(data.map(d => d.subject_name))];
  const studentsMap = {};

  data.forEach(row => {
    if (!studentsMap[row.roll_number]) studentsMap[row.roll_number] = {};
    studentsMap[row.roll_number][row.subject_name] = row;
  });

  // Construct table headers
  let thHtml = `<th style="min-width: 150px; position: sticky; left: 0; z-index: 1;">Student Roll</th>`;
  subjects.forEach(s => thHtml += `<th>${s}</th>`);
  head.innerHTML = thHtml;

  // Construct table rows (color codes: green/yellow/red)
  let trHtml = '';
  for (const [roll, subStats] of Object.entries(studentsMap)) {
    trHtml += `<tr><td style="position: sticky; left: 0; background: var(--surface); z-index: 1;"><code>${roll}</code></td>`;
    
    subjects.forEach(sub => {
      const cell = subStats[sub];
      if (!cell) {
        trHtml += `<td style="background:#f3f4f6; color:#9ca3af; text-align:center;">N/A</td>`;
      } else {
        let bgColor = '#f3f4f6'; // Missing
        let txColor = '#000000';
        if (cell.subject_risk === 'High Risk') { bgColor = '#fecaca'; txColor = '#991b1b'; } // Red
        else if (cell.subject_risk === 'Medium Risk') { bgColor = '#fde68a'; txColor = '#92400e'; } // Yellow
        else if (cell.subject_risk === 'Low Risk') { bgColor = '#bbf7d0'; txColor = '#166534'; } // Green

        trHtml += `<td style="background:${bgColor}; color:${txColor}; text-align:center; font-weight:600; font-size:0.9rem;">${cell.total_marks}</td>`;
      }
    });
    trHtml += `</tr>`;
  }
  
  body.innerHTML = trHtml;
}

window.addEventListener('themeChanged', () => {
  Object.values(charts).forEach(c => c && c.update());
});
