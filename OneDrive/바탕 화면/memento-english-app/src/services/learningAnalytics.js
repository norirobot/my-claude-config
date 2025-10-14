/**
 * Learning Analytics Service
 * 학습 패턴 분석 서비스
 *
 * 기능:
 * - 일일/주간/월간 학습 통계
 * - 영어 사용 비율 추세 분석
 * - 학습 시간 패턴 분석
 * - 진척도 추적
 */

class LearningAnalytics {
  constructor(db) {
    this.db = db;
  }

  /**
   * 대시보드 전체 요약 데이터 가져오기
   */
  async getDashboardSummary(userId, days = 30) {
    const [overview, trends, recentActivity] = await Promise.all([
      this.getOverviewStats(userId, days),
      this.getLearningTrends(userId, days),
      this.getRecentActivity(userId, 7)
    ]);

    return {
      overview,
      trends,
      recentActivity,
      generatedAt: new Date().toISOString()
    };
  }

  /**
   * 전체 개요 통계
   */
  async getOverviewStats(userId, days = 30) {
    const stats = await this.db.all(
      `SELECT
        COUNT(*) as total_days,
        SUM(english_messages) as total_english,
        SUM(korean_messages) as total_korean,
        SUM(mixed_messages) as total_mixed,
        SUM(english_messages + korean_messages + mixed_messages) as total_messages,
        AVG(english_messages + korean_messages + mixed_messages) as avg_messages_per_day,
        SUM(study_time_minutes) as total_study_time
       FROM learning_stats
       WHERE user_id = ? AND date >= date('now', '-${days} days')`,
      [userId]
    );

    const result = stats[0];

    // 영어 사용 비율 계산
    const totalMessages = result.total_messages || 0;
    const englishPercentage = totalMessages > 0
      ? ((result.total_english / totalMessages) * 100).toFixed(1)
      : 0;

    // 연속 학습 일수 계산
    const streakDays = await this.getCurrentStreak(userId);

    return {
      totalDays: result.total_days || 0,
      totalMessages: totalMessages,
      totalEnglish: result.total_english || 0,
      totalKorean: result.total_korean || 0,
      totalMixed: result.total_mixed || 0,
      avgMessagesPerDay: parseFloat((result.avg_messages_per_day || 0).toFixed(1)),
      totalStudyTime: result.total_study_time || 0,
      englishPercentage: parseFloat(englishPercentage),
      streakDays: streakDays
    };
  }

  /**
   * 학습 트렌드 분석 (일별 데이터)
   */
  async getLearningTrends(userId, days = 30) {
    const dailyStats = await this.db.all(
      `SELECT
        date,
        english_messages,
        korean_messages,
        mixed_messages,
        (english_messages + korean_messages + mixed_messages) as total_messages,
        study_time_minutes,
        CASE
          WHEN (english_messages + korean_messages + mixed_messages) > 0
          THEN CAST(english_messages AS FLOAT) / (english_messages + korean_messages + mixed_messages) * 100
          ELSE 0
        END as english_percentage
       FROM learning_stats
       WHERE user_id = ? AND date >= date('now', '-${days} days')
       ORDER BY date ASC`,
      [userId]
    );

    return dailyStats.map(day => ({
      date: day.date,
      messages: {
        english: day.english_messages,
        korean: day.korean_messages,
        mixed: day.mixed_messages,
        total: day.total_messages
      },
      studyTime: day.study_time_minutes,
      englishPercentage: parseFloat(day.english_percentage.toFixed(1))
    }));
  }

  /**
   * 최근 활동 내역
   */
  async getRecentActivity(userId, days = 7) {
    const sessions = await this.db.all(
      `SELECT
        s.session_id,
        s.start_time,
        s.end_time,
        s.message_count,
        s.english_percentage,
        COUNT(c.id) as actual_messages
       FROM sessions s
       LEFT JOIN conversations c ON s.session_id = c.session_id
       WHERE s.user_id = ? AND date(s.start_time) >= date('now', '-${days} days')
       GROUP BY s.session_id
       ORDER BY s.start_time DESC
       LIMIT 10`,
      [userId]
    );

    return sessions.map(session => {
      const startTime = new Date(session.start_time);
      const endTime = session.end_time ? new Date(session.end_time) : new Date();
      const duration = Math.round((endTime - startTime) / 1000 / 60); // minutes

      return {
        sessionId: session.session_id,
        date: session.start_time.split(' ')[0],
        startTime: session.start_time,
        endTime: session.end_time,
        duration: duration,
        messageCount: session.actual_messages || session.message_count,
        englishPercentage: parseFloat((session.english_percentage || 0).toFixed(1))
      };
    });
  }

  /**
   * 현재 연속 학습 일수 계산
   */
  async getCurrentStreak(userId) {
    const allDates = await this.db.all(
      `SELECT DISTINCT date
       FROM learning_stats
       WHERE user_id = ?
       ORDER BY date DESC`,
      [userId]
    );

    if (allDates.length === 0) return 0;

    let streak = 0;
    const today = new Date().toISOString().split('T')[0];
    let currentDate = new Date(today);

    for (const row of allDates) {
      const dateStr = row.date;
      const expectedDate = currentDate.toISOString().split('T')[0];

      if (dateStr === expectedDate) {
        streak++;
        currentDate.setDate(currentDate.getDate() - 1);
      } else if (dateStr < expectedDate) {
        // 날짜가 건너뛰어짐 - 연속 끊김
        break;
      }
    }

    return streak;
  }

  /**
   * 주간 비교 분석
   */
  async getWeeklyComparison(userId) {
    const thisWeek = await this.getWeekStats(userId, 0);
    const lastWeek = await this.getWeekStats(userId, 1);

    return {
      thisWeek,
      lastWeek,
      comparison: {
        messageDiff: thisWeek.totalMessages - lastWeek.totalMessages,
        englishDiff: thisWeek.englishPercentage - lastWeek.englishPercentage,
        studyTimeDiff: thisWeek.studyTime - lastWeek.studyTime
      }
    };
  }

  /**
   * 특정 주의 통계 가져오기
   */
  async getWeekStats(userId, weeksAgo = 0) {
    const startDay = weeksAgo * 7;
    const endDay = (weeksAgo + 1) * 7;

    const stats = await this.db.all(
      `SELECT
        SUM(english_messages) as english,
        SUM(korean_messages) as korean,
        SUM(mixed_messages) as mixed,
        SUM(english_messages + korean_messages + mixed_messages) as total,
        SUM(study_time_minutes) as study_time
       FROM learning_stats
       WHERE user_id = ?
       AND date >= date('now', '-${endDay} days')
       AND date < date('now', '-${startDay} days')`,
      [userId]
    );

    const result = stats[0];
    const total = result.total || 0;
    const englishPercentage = total > 0
      ? ((result.english / total) * 100).toFixed(1)
      : 0;

    return {
      totalMessages: total,
      englishMessages: result.english || 0,
      koreanMessages: result.korean || 0,
      mixedMessages: result.mixed || 0,
      studyTime: result.study_time || 0,
      englishPercentage: parseFloat(englishPercentage)
    };
  }

  /**
   * 시간대별 활동 패턴 분석
   */
  async getHourlyPattern(userId, days = 30) {
    const conversations = await this.db.all(
      `SELECT
        strftime('%H', timestamp) as hour,
        COUNT(*) as message_count
       FROM conversations
       WHERE user_id = ? AND timestamp >= datetime('now', '-${days} days')
       GROUP BY hour
       ORDER BY hour`,
      [userId]
    );

    // 0-23시까지 배열 초기화
    const hourlyData = Array(24).fill(0);

    conversations.forEach(row => {
      const hour = parseInt(row.hour);
      hourlyData[hour] = row.message_count;
    });

    return hourlyData;
  }

  /**
   * 요일별 활동 패턴 분석
   */
  async getWeekdayPattern(userId, days = 30) {
    const conversations = await this.db.all(
      `SELECT
        strftime('%w', timestamp) as weekday,
        COUNT(*) as message_count
       FROM conversations
       WHERE user_id = ? AND timestamp >= datetime('now', '-${days} days')
       GROUP BY weekday
       ORDER BY weekday`,
      [userId]
    );

    // 일요일(0) ~ 토요일(6) 배열
    const weekdayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const weekdayData = weekdayNames.map((name, index) => ({
      day: name,
      dayKr: ['일', '월', '화', '수', '목', '금', '토'][index],
      messages: 0
    }));

    conversations.forEach(row => {
      const weekday = parseInt(row.weekday);
      weekdayData[weekday].messages = row.message_count;
    });

    return weekdayData;
  }

  /**
   * 진척도 분석
   */
  async getProgressAnalysis(userId) {
    // 최근 30일을 3개 구간으로 나눔 (10일씩)
    const periods = [
      { name: 'Recent (0-10 days)', start: 0, end: 10 },
      { name: 'Middle (10-20 days)', start: 10, end: 20 },
      { name: 'Earlier (20-30 days)', start: 20, end: 30 }
    ];

    const periodStats = await Promise.all(
      periods.map(period => this.getPeriodStats(userId, period.start, period.end))
    );

    return periods.map((period, index) => ({
      period: period.name,
      ...periodStats[index]
    }));
  }

  /**
   * 특정 기간의 통계
   */
  async getPeriodStats(userId, startDaysAgo, endDaysAgo) {
    const stats = await this.db.all(
      `SELECT
        COUNT(DISTINCT date) as active_days,
        SUM(english_messages) as english,
        SUM(korean_messages) as korean,
        SUM(mixed_messages) as mixed,
        SUM(english_messages + korean_messages + mixed_messages) as total,
        AVG(english_messages + korean_messages + mixed_messages) as avg_per_day
       FROM learning_stats
       WHERE user_id = ?
       AND date >= date('now', '-${endDaysAgo} days')
       AND date < date('now', '-${startDaysAgo} days')`,
      [userId]
    );

    const result = stats[0];
    const total = result.total || 0;
    const englishPercentage = total > 0
      ? ((result.english / total) * 100).toFixed(1)
      : 0;

    return {
      activeDays: result.active_days || 0,
      totalMessages: total,
      avgMessagesPerDay: parseFloat((result.avg_per_day || 0).toFixed(1)),
      englishPercentage: parseFloat(englishPercentage)
    };
  }

  /**
   * 학습 목표 대비 진행률
   */
  async getGoalProgress(userId, dailyGoal = 20) {
    const today = new Date().toISOString().split('T')[0];

    const todayStats = await this.db.get(
      `SELECT
        (english_messages + korean_messages + mixed_messages) as total_messages
       FROM learning_stats
       WHERE user_id = ? AND date = ?`,
      [userId, today]
    );

    const currentMessages = todayStats ? todayStats.total_messages : 0;
    const progress = Math.min(100, ((currentMessages / dailyGoal) * 100).toFixed(1));

    return {
      dailyGoal: dailyGoal,
      currentMessages: currentMessages,
      progress: parseFloat(progress),
      remaining: Math.max(0, dailyGoal - currentMessages)
    };
  }

  /**
   * 최고 기록 조회
   */
  async getBestRecords(userId) {
    const [mostMessages, longestStreak, bestEnglishDay] = await Promise.all([
      // 가장 많은 메시지를 보낸 날
      this.db.get(
        `SELECT
          date,
          (english_messages + korean_messages + mixed_messages) as total_messages
         FROM learning_stats
         WHERE user_id = ?
         ORDER BY total_messages DESC
         LIMIT 1`,
        [userId]
      ),

      // 가장 긴 연속 학습 기록
      this.getLongestStreak(userId),

      // 영어 사용 비율이 가장 높았던 날
      this.db.get(
        `SELECT
          date,
          english_messages,
          (english_messages + korean_messages + mixed_messages) as total_messages,
          CAST(english_messages AS FLOAT) / (english_messages + korean_messages + mixed_messages) * 100 as english_percentage
         FROM learning_stats
         WHERE user_id = ? AND total_messages > 5
         ORDER BY english_percentage DESC
         LIMIT 1`,
        [userId]
      )
    ]);

    return {
      mostMessages: mostMessages ? {
        date: mostMessages.date,
        count: mostMessages.total_messages
      } : null,
      longestStreak: longestStreak,
      bestEnglishDay: bestEnglishDay ? {
        date: bestEnglishDay.date,
        percentage: parseFloat(bestEnglishDay.english_percentage.toFixed(1))
      } : null
    };
  }

  /**
   * 역대 가장 긴 연속 학습 일수
   */
  async getLongestStreak(userId) {
    const allDates = await this.db.all(
      `SELECT DISTINCT date
       FROM learning_stats
       WHERE user_id = ?
       ORDER BY date DESC`,
      [userId]
    );

    if (allDates.length === 0) return 0;

    let maxStreak = 1;
    let currentStreak = 1;

    for (let i = 0; i < allDates.length - 1; i++) {
      const currentDate = new Date(allDates[i].date);
      const nextDate = new Date(allDates[i + 1].date);

      const dayDiff = Math.round((currentDate - nextDate) / (1000 * 60 * 60 * 24));

      if (dayDiff === 1) {
        currentStreak++;
        maxStreak = Math.max(maxStreak, currentStreak);
      } else {
        currentStreak = 1;
      }
    }

    return maxStreak;
  }
}

module.exports = LearningAnalytics;
