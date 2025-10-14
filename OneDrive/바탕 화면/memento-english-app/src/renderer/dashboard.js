/**
 * Dashboard.js
 * Learning Analytics Dashboard
 * Phase 3.4: 통계 대시보드 UI
 */

const { ipcRenderer } = require('electron');

// Chart instances
let trendsChart = null;
let englishChart = null;
let weekdayChart = null;
let hourlyChart = null;

// Go back to main conversation page
function goBack() {
    window.location.href = 'index.html';
}

// Load dashboard data
async function loadDashboard() {
    try {
        showLoading();
        hideError();

        console.log('📊 Loading dashboard data...');

        // Fetch data from IPC handlers
        const [dashboard, bestRecords, weekdayPattern, hourlyPattern] = await Promise.all([
            ipcRenderer.invoke('get-learning-dashboard', 7),
            ipcRenderer.invoke('get-best-records'),
            ipcRenderer.invoke('get-weekday-pattern', 30),
            ipcRenderer.invoke('get-hourly-pattern', 30)
        ]);

        console.log('✅ Dashboard data loaded:', {
            dashboard: dashboard.success,
            bestRecords: bestRecords.success,
            weekdayPattern: weekdayPattern.success,
            hourlyPattern: hourlyPattern.success
        });

        if (!dashboard.success) {
            throw new Error(dashboard.error || 'Failed to load dashboard');
        }

        // Render dashboard
        renderOverviewStats(dashboard.data.overview);
        renderBestRecords(bestRecords.data);
        renderTrendsChart(dashboard.data.trends);
        renderEnglishChart(dashboard.data.trends);
        renderWeekdayChart(weekdayPattern.data);
        renderHourlyChart(hourlyPattern.data);
        renderRecentActivity(dashboard.data.recentActivity);

        hideLoading();
        showDashboard();

    } catch (error) {
        console.error('❌ Failed to load dashboard:', error);
        hideLoading();
        showError(error.message || 'Failed to load dashboard data');
    }
}

// Render overview statistics
function renderOverviewStats(overview) {
    const statsHtml = `
        <div class="stat-card">
            <div class="stat-label">총 메시지</div>
            <div class="stat-value">${overview.totalMessages}</div>
            <div class="stat-subtitle">영어 ${overview.totalEnglish} | 한국어 ${overview.totalKorean} | 혼합 ${overview.totalMixed}</div>
        </div>
        <div class="stat-card">
            <div class="stat-label">영어 사용률</div>
            <div class="stat-value">${overview.englishPercentage}%</div>
            <div class="stat-subtitle">목표: 100%</div>
        </div>
        <div class="stat-card">
            <div class="stat-label">연속 학습 일수</div>
            <div class="stat-value">${overview.streakDays}</div>
            <div class="stat-subtitle">🔥 연속 기록</div>
        </div>
        <div class="stat-card">
            <div class="stat-label">일평균 메시지</div>
            <div class="stat-value">${overview.avgMessagesPerDay}</div>
            <div class="stat-subtitle">최근 ${overview.totalDays}일 기준</div>
        </div>
    `;

    document.getElementById('overviewStats').innerHTML = statsHtml;
}

// Render best records
function renderBestRecords(records) {
    const recordsHtml = `
        <div class="record-item">
            <div class="record-label">최다 메시지</div>
            <div class="record-value">${records.mostMessages ? records.mostMessages.count : 0}</div>
            <div class="record-date">${records.mostMessages ? records.mostMessages.date : 'N/A'}</div>
        </div>
        <div class="record-item">
            <div class="record-label">최장 연속 학습</div>
            <div class="record-value">${records.longestStreak || 0}일</div>
            <div class="record-date">🔥 최고 기록</div>
        </div>
        <div class="record-item">
            <div class="record-label">최고 영어 사용률</div>
            <div class="record-value">${records.bestEnglishDay ? records.bestEnglishDay.percentage : 0}%</div>
            <div class="record-date">${records.bestEnglishDay ? records.bestEnglishDay.date : 'N/A'}</div>
        </div>
    `;

    document.getElementById('bestRecords').innerHTML = recordsHtml;
}

// Render trends chart
function renderTrendsChart(trends) {
    const ctx = document.getElementById('trendsChart');
    if (!ctx) return;

    if (trends.length === 0) {
        ctx.parentElement.innerHTML = '<div class="no-data"><div class="no-data-icon">📭</div><p>아직 데이터가 없습니다.<br/>대화를 시작해보세요!</p></div>';
        return;
    }

    // Destroy existing chart
    if (trendsChart) {
        trendsChart.destroy();
    }

    const dates = trends.map(t => t.date);
    const totalMessages = trends.map(t => t.messages.total);
    const englishMessages = trends.map(t => t.messages.english);

    trendsChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: dates,
            datasets: [
                {
                    label: '전체 메시지',
                    data: totalMessages,
                    borderColor: '#61dafb',
                    backgroundColor: 'rgba(97, 218, 251, 0.1)',
                    tension: 0.4,
                    fill: true
                },
                {
                    label: '영어 메시지',
                    data: englishMessages,
                    borderColor: '#22c55e',
                    backgroundColor: 'rgba(34, 197, 94, 0.1)',
                    tension: 0.4,
                    fill: true
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    labels: { color: '#cbd5e1' }
                }
            },
            scales: {
                x: {
                    ticks: { color: '#94a3b8' },
                    grid: { color: '#334155' }
                },
                y: {
                    ticks: { color: '#94a3b8' },
                    grid: { color: '#334155' },
                    beginAtZero: true
                }
            }
        }
    });
}

// Render English percentage chart
function renderEnglishChart(trends) {
    const ctx = document.getElementById('englishChart');
    if (!ctx) return;

    if (trends.length === 0) {
        ctx.parentElement.innerHTML = '<div class="no-data"><div class="no-data-icon">📭</div><p>아직 데이터가 없습니다.</p></div>';
        return;
    }

    // Destroy existing chart
    if (englishChart) {
        englishChart.destroy();
    }

    const dates = trends.map(t => t.date);
    const percentages = trends.map(t => t.englishPercentage);

    englishChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: dates,
            datasets: [{
                label: '영어 사용 비율 (%)',
                data: percentages,
                backgroundColor: percentages.map(p =>
                    p >= 80 ? '#22c55e' : p >= 50 ? '#f59e0b' : '#ef4444'
                ),
                borderRadius: 8
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    labels: { color: '#cbd5e1' }
                }
            },
            scales: {
                x: {
                    ticks: { color: '#94a3b8' },
                    grid: { color: '#334155' }
                },
                y: {
                    ticks: { color: '#94a3b8' },
                    grid: { color: '#334155' },
                    beginAtZero: true,
                    max: 100
                }
            }
        }
    });
}

// Render weekday pattern chart
function renderWeekdayChart(weekdayData) {
    const ctx = document.getElementById('weekdayChart');
    if (!ctx) return;

    const totalMessages = weekdayData.reduce((sum, day) => sum + day.messages, 0);

    if (totalMessages === 0) {
        ctx.parentElement.innerHTML = '<div class="no-data"><div class="no-data-icon">📭</div><p>아직 데이터가 없습니다.</p></div>';
        return;
    }

    // Destroy existing chart
    if (weekdayChart) {
        weekdayChart.destroy();
    }

    const labels = weekdayData.map(d => d.dayKr);
    const data = weekdayData.map(d => d.messages);

    weekdayChart = new Chart(ctx, {
        type: 'radar',
        data: {
            labels: labels,
            datasets: [{
                label: '메시지 수',
                data: data,
                borderColor: '#a855f7',
                backgroundColor: 'rgba(168, 85, 247, 0.2)',
                pointBackgroundColor: '#a855f7',
                pointBorderColor: '#fff',
                pointHoverBackgroundColor: '#fff',
                pointHoverBorderColor: '#a855f7'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    labels: { color: '#cbd5e1' }
                }
            },
            scales: {
                r: {
                    ticks: { color: '#94a3b8', backdropColor: 'transparent' },
                    grid: { color: '#334155' },
                    pointLabels: { color: '#cbd5e1' },
                    beginAtZero: true
                }
            }
        }
    });
}

// Render hourly pattern chart
function renderHourlyChart(hourlyData) {
    const ctx = document.getElementById('hourlyChart');
    if (!ctx) return;

    const totalMessages = hourlyData.reduce((sum, count) => sum + count, 0);

    if (totalMessages === 0) {
        ctx.parentElement.innerHTML = '<div class="no-data"><div class="no-data-icon">📭</div><p>아직 데이터가 없습니다.</p></div>';
        return;
    }

    // Destroy existing chart
    if (hourlyChart) {
        hourlyChart.destroy();
    }

    const labels = Array.from({ length: 24 }, (_, i) => `${i}:00`);

    hourlyChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: '메시지 수',
                data: hourlyData,
                borderColor: '#f59e0b',
                backgroundColor: 'rgba(245, 158, 11, 0.1)',
                tension: 0.4,
                fill: true
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    labels: { color: '#cbd5e1' }
                }
            },
            scales: {
                x: {
                    ticks: { color: '#94a3b8' },
                    grid: { color: '#334155' }
                },
                y: {
                    ticks: { color: '#94a3b8' },
                    grid: { color: '#334155' },
                    beginAtZero: true
                }
            }
        }
    });
}

// Render recent activity
function renderRecentActivity(activities) {
    const activityList = document.getElementById('recentActivity');

    if (activities.length === 0) {
        activityList.innerHTML = '<div class="no-data"><div class="no-data-icon">📭</div><p>아직 활동 내역이 없습니다.</p></div>';
        return;
    }

    const activityHtml = activities.map(activity => `
        <div class="activity-item">
            <div class="activity-info">
                <div class="activity-date">${activity.date}</div>
                <div class="activity-stats">
                    ${activity.messageCount}개 메시지 | ${activity.duration}분 | 영어 ${activity.englishPercentage}%
                </div>
            </div>
            <div class="activity-badge">${activity.englishPercentage >= 80 ? '🌟 우수' : activity.englishPercentage >= 50 ? '👍 양호' : '💪 분발'}</div>
        </div>
    `).join('');

    activityList.innerHTML = activityHtml;
}

// UI Helper functions
function showLoading() {
    document.getElementById('loadingIndicator').style.display = 'block';
    document.getElementById('dashboardContent').style.display = 'none';
    document.getElementById('errorMessage').style.display = 'none';
}

function hideLoading() {
    document.getElementById('loadingIndicator').style.display = 'none';
}

function showDashboard() {
    document.getElementById('dashboardContent').style.display = 'block';
}

function showError(message) {
    const errorElement = document.getElementById('errorMessage');
    errorElement.innerHTML = `
        <h3>❌ 오류 발생</h3>
        <p>${message}</p>
        <p style="font-size: 0.9em; margin-top: 10px;">대화를 먼저 시작해보세요!</p>
    `;
    errorElement.style.display = 'block';
}

function hideError() {
    document.getElementById('errorMessage').style.display = 'none';
}

// Load dashboard on page load
window.addEventListener('DOMContentLoaded', () => {
    console.log('📊 Dashboard page loaded');
    loadDashboard();
});

// Refresh every 30 seconds
setInterval(() => {
    console.log('🔄 Auto-refreshing dashboard...');
    loadDashboard();
}, 30000);
