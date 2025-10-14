/**
 * Learning Analytics Test Script
 * 학습 패턴 분석 기능 테스트
 */

const DatabaseService = require('./src/services/database.js');
const LearningAnalytics = require('./src/services/learningAnalytics.js');

async function testAnalytics() {
  console.log('🔍 Starting Learning Analytics Test...\n');

  const db = new DatabaseService();
  let analytics;

  try {
    // Initialize database
    await db.initialize();
    console.log('✅ Database initialized\n');

    // Get or create user
    const user = await db.getOrCreateUser('test_user');
    console.log(`✅ Using user: ${user.username} (ID: ${user.id})\n`);

    // Initialize analytics
    analytics = new LearningAnalytics(db);
    console.log('✅ Analytics initialized\n');

    // Test 1: Overview Stats
    console.log('📊 Test 1: Overview Statistics (Last 30 days)');
    console.log('='.repeat(60));
    const overview = await analytics.getOverviewStats(user.id, 30);
    console.log(JSON.stringify(overview, null, 2));
    console.log('');

    // Test 2: Learning Trends
    console.log('📈 Test 2: Learning Trends (Last 7 days)');
    console.log('='.repeat(60));
    const trends = await analytics.getLearningTrends(user.id, 7);
    if (trends.length > 0) {
      console.log(`Found ${trends.length} days of data:`);
      trends.forEach(day => {
        console.log(`  ${day.date}:`);
        console.log(`    Total Messages: ${day.messages.total}`);
        console.log(`    English: ${day.messages.english}, Korean: ${day.messages.korean}, Mixed: ${day.messages.mixed}`);
        console.log(`    English %: ${day.englishPercentage}%`);
      });
    } else {
      console.log('  No trend data available yet');
    }
    console.log('');

    // Test 3: Weekly Comparison
    console.log('📅 Test 3: Weekly Comparison');
    console.log('='.repeat(60));
    const weeklyComp = await analytics.getWeeklyComparison(user.id);
    console.log('This Week:', JSON.stringify(weeklyComp.thisWeek, null, 2));
    console.log('Last Week:', JSON.stringify(weeklyComp.lastWeek, null, 2));
    console.log('Comparison:', JSON.stringify(weeklyComp.comparison, null, 2));
    console.log('');

    // Test 4: Hourly Pattern
    console.log('🕐 Test 4: Hourly Activity Pattern');
    console.log('='.repeat(60));
    const hourlyPattern = await analytics.getHourlyPattern(user.id, 30);
    const activeHours = hourlyPattern.map((count, hour) => ({ hour, count }))
      .filter(h => h.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    if (activeHours.length > 0) {
      console.log('Top 5 Most Active Hours:');
      activeHours.forEach(({ hour, count }) => {
        console.log(`  ${hour}:00 - ${count} messages`);
      });
    } else {
      console.log('  No hourly data available yet');
    }
    console.log('');

    // Test 5: Weekday Pattern
    console.log('📆 Test 5: Weekday Activity Pattern');
    console.log('='.repeat(60));
    const weekdayPattern = await analytics.getWeekdayPattern(user.id, 30);
    weekdayPattern.forEach(day => {
      if (day.messages > 0) {
        console.log(`  ${day.dayKr} (${day.day}): ${day.messages} messages`);
      }
    });
    console.log('');

    // Test 6: Progress Analysis
    console.log('📊 Test 6: Progress Analysis (3 Periods)');
    console.log('='.repeat(60));
    const progress = await analytics.getProgressAnalysis(user.id);
    progress.forEach(period => {
      console.log(`${period.period}:`);
      console.log(`  Active Days: ${period.activeDays}`);
      console.log(`  Total Messages: ${period.totalMessages}`);
      console.log(`  Avg/Day: ${period.avgMessagesPerDay}`);
      console.log(`  English %: ${period.englishPercentage}%`);
      console.log('');
    });

    // Test 7: Goal Progress
    console.log('🎯 Test 7: Today\'s Goal Progress (Goal: 20 messages)');
    console.log('='.repeat(60));
    const goalProgress = await analytics.getGoalProgress(user.id, 20);
    console.log(JSON.stringify(goalProgress, null, 2));
    console.log('');

    // Test 8: Best Records
    console.log('🏆 Test 8: Personal Best Records');
    console.log('='.repeat(60));
    const bestRecords = await analytics.getBestRecords(user.id);
    console.log('Most Messages in a Day:',
      bestRecords.mostMessages
        ? `${bestRecords.mostMessages.count} (${bestRecords.mostMessages.date})`
        : 'N/A'
    );
    console.log('Longest Streak:',
      bestRecords.longestStreak
        ? `${bestRecords.longestStreak} days`
        : 'N/A'
    );
    console.log('Best English Day:',
      bestRecords.bestEnglishDay
        ? `${bestRecords.bestEnglishDay.percentage}% (${bestRecords.bestEnglishDay.date})`
        : 'N/A'
    );
    console.log('');

    // Test 9: Recent Activity
    console.log('⏱️  Test 9: Recent Activity (Last 7 days)');
    console.log('='.repeat(60));
    const recentActivity = await analytics.getRecentActivity(user.id, 7);
    if (recentActivity.length > 0) {
      console.log(`Found ${recentActivity.length} recent sessions:`);
      recentActivity.forEach(session => {
        console.log(`  ${session.date}:`);
        console.log(`    Duration: ${session.duration} minutes`);
        console.log(`    Messages: ${session.messageCount}`);
        console.log(`    English %: ${session.englishPercentage}%`);
      });
    } else {
      console.log('  No recent activity found');
    }
    console.log('');

    // Test 10: Full Dashboard Summary
    console.log('🎯 Test 10: Complete Dashboard Summary');
    console.log('='.repeat(60));
    const dashboard = await analytics.getDashboardSummary(user.id, 30);
    console.log('Dashboard Generated At:', dashboard.generatedAt);
    console.log('\nOverview:');
    console.log(JSON.stringify(dashboard.overview, null, 2));
    console.log('\nRecent Activity Summary:');
    console.log(`  Sessions: ${dashboard.recentActivity.length}`);
    console.log('');

    // All tests complete
    console.log('='.repeat(60));
    console.log('🎉 All Analytics Tests Completed!\n');

    await db.close();

  } catch (error) {
    console.error('❌ Test failed:', error.message);
    console.error(error);
    await db.close();
    process.exit(1);
  }
}

// Run tests
testAnalytics();
