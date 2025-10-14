/**
 * Database Service Module
 * SQLite 데이터베이스 관리 모듈
 *
 * 기능:
 * - 데이터베이스 초기화 및 연결
 * - 대화 기록 저장 및 조회
 * - 학습 통계 추적
 * - 사용자 데이터 관리
 */

const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

class DatabaseService {
  constructor(dbPath = null) {
    // 데이터베이스 파일 경로 설정
    this.dbPath = dbPath || path.join(__dirname, '../../data/conversations.db');
    this.db = null;

    // data 디렉토리가 없으면 생성
    const dataDir = path.dirname(this.dbPath);
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
  }

  /**
   * 데이터베이스 연결 초기화
   */
  async initialize() {
    return new Promise((resolve, reject) => {
      this.db = new sqlite3.Database(this.dbPath, (err) => {
        if (err) {
          console.error('❌ Database connection error:', err.message);
          reject(err);
        } else {
          console.log('✅ Connected to SQLite database:', this.dbPath);
          this.createTables()
            .then(() => resolve())
            .catch((err) => reject(err));
        }
      });
    });
  }

  /**
   * 테이블 생성 (없으면)
   */
  async createTables() {
    const tables = [
      // 1. Users 테이블 - 사용자 정보
      `CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        last_active DATETIME DEFAULT CURRENT_TIMESTAMP,
        total_conversations INTEGER DEFAULT 0,
        total_messages INTEGER DEFAULT 0
      )`,

      // 2. Conversations 테이블 - 대화 기록
      `CREATE TABLE IF NOT EXISTS conversations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        role TEXT NOT NULL CHECK(role IN ('user', 'assistant')),
        content TEXT NOT NULL,
        language TEXT CHECK(language IN ('english', 'korean', 'mixed')),
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
        session_id TEXT,
        FOREIGN KEY (user_id) REFERENCES users (id)
      )`,

      // 3. Learning Stats 테이블 - 학습 통계
      `CREATE TABLE IF NOT EXISTS learning_stats (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        date DATE DEFAULT (date('now')),
        english_messages INTEGER DEFAULT 0,
        korean_messages INTEGER DEFAULT 0,
        mixed_messages INTEGER DEFAULT 0,
        total_words INTEGER DEFAULT 0,
        study_time_minutes INTEGER DEFAULT 0,
        FOREIGN KEY (user_id) REFERENCES users (id),
        UNIQUE(user_id, date)
      )`,

      // 4. Sessions 테이블 - 세션 추적
      `CREATE TABLE IF NOT EXISTS sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        session_id TEXT UNIQUE NOT NULL,
        start_time DATETIME DEFAULT CURRENT_TIMESTAMP,
        end_time DATETIME,
        message_count INTEGER DEFAULT 0,
        english_percentage REAL DEFAULT 0.0,
        FOREIGN KEY (user_id) REFERENCES users (id)
      )`,

      // 5. Error Patterns 테이블 - 실수 패턴 추적 (Phase 5.1)
      `CREATE TABLE IF NOT EXISTS error_patterns (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        error_type TEXT NOT NULL CHECK(error_type IN ('grammar', 'vocabulary', 'pronunciation', 'expression')),
        original_phrase TEXT NOT NULL,
        corrected_phrase TEXT NOT NULL,
        explanation TEXT,
        context TEXT,
        first_occurrence DATETIME DEFAULT CURRENT_TIMESTAMP,
        last_reviewed DATETIME,
        next_review_date DATETIME,
        review_count INTEGER DEFAULT 0,
        mastery_level INTEGER DEFAULT 0 CHECK(mastery_level >= 0 AND mastery_level <= 5),
        status TEXT DEFAULT 'learning' CHECK(status IN ('learning', 'reviewing', 'mastered')),
        conversation_id INTEGER,
        FOREIGN KEY (user_id) REFERENCES users (id),
        FOREIGN KEY (conversation_id) REFERENCES conversations (id)
      )`
    ];

    for (const sql of tables) {
      await this.run(sql);
    }

    console.log('✅ All database tables created successfully');
  }

  /**
   * SQL 실행 헬퍼 (Promise 래퍼)
   */
  run(sql, params = []) {
    return new Promise((resolve, reject) => {
      this.db.run(sql, params, function(err) {
        if (err) {
          console.error('❌ SQL Error:', err.message);
          console.error('SQL:', sql);
          reject(err);
        } else {
          resolve({ lastID: this.lastID, changes: this.changes });
        }
      });
    });
  }

  /**
   * SQL 조회 헬퍼 (단일 결과)
   */
  get(sql, params = []) {
    return new Promise((resolve, reject) => {
      this.db.get(sql, params, (err, row) => {
        if (err) {
          console.error('❌ SQL Error:', err.message);
          reject(err);
        } else {
          resolve(row);
        }
      });
    });
  }

  /**
   * SQL 조회 헬퍼 (다중 결과)
   */
  all(sql, params = []) {
    return new Promise((resolve, reject) => {
      this.db.all(sql, params, (err, rows) => {
        if (err) {
          console.error('❌ SQL Error:', err.message);
          reject(err);
        } else {
          resolve(rows);
        }
      });
    });
  }

  /**
   * 사용자 생성 또는 가져오기
   */
  async getOrCreateUser(username = 'default_user') {
    // 기존 사용자 확인
    let user = await this.get('SELECT * FROM users WHERE username = ?', [username]);

    if (!user) {
      // 새 사용자 생성
      const result = await this.run(
        'INSERT INTO users (username) VALUES (?)',
        [username]
      );
      user = await this.get('SELECT * FROM users WHERE id = ?', [result.lastID]);
      console.log('✅ New user created:', username);
    } else {
      // 마지막 활동 시간 업데이트
      await this.run(
        'UPDATE users SET last_active = CURRENT_TIMESTAMP WHERE id = ?',
        [user.id]
      );
    }

    return user;
  }

  /**
   * 대화 메시지 저장
   */
  async saveMessage(userId, role, content, language, sessionId = null) {
    const result = await this.run(
      `INSERT INTO conversations (user_id, role, content, language, session_id)
       VALUES (?, ?, ?, ?, ?)`,
      [userId, role, content, language, sessionId]
    );

    // 사용자 통계 업데이트
    await this.run(
      'UPDATE users SET total_messages = total_messages + 1 WHERE id = ?',
      [userId]
    );

    // 학습 통계 업데이트
    await this.updateLearningStats(userId, language);

    return result.lastID;
  }

  /**
   * 학습 통계 업데이트
   */
  async updateLearningStats(userId, language) {
    const today = new Date().toISOString().split('T')[0];

    // 오늘 날짜 통계 확인
    let stats = await this.get(
      'SELECT * FROM learning_stats WHERE user_id = ? AND date = ?',
      [userId, today]
    );

    if (!stats) {
      // 새 통계 레코드 생성
      await this.run(
        'INSERT INTO learning_stats (user_id, date) VALUES (?, ?)',
        [userId, today]
      );
    }

    // 언어별 카운트 증가
    const column = language === 'english' ? 'english_messages' :
                   language === 'korean' ? 'korean_messages' : 'mixed_messages';

    await this.run(
      `UPDATE learning_stats SET ${column} = ${column} + 1 WHERE user_id = ? AND date = ?`,
      [userId, today]
    );
  }

  /**
   * 최근 대화 기록 조회
   */
  async getRecentMessages(userId, limit = 10) {
    return await this.all(
      `SELECT * FROM conversations
       WHERE user_id = ?
       ORDER BY timestamp DESC
       LIMIT ?`,
      [userId, limit]
    );
  }

  /**
   * 학습 통계 조회 (기간별)
   */
  async getLearningStats(userId, days = 7) {
    return await this.all(
      `SELECT * FROM learning_stats
       WHERE user_id = ?
       AND date >= date('now', '-${days} days')
       ORDER BY date DESC`,
      [userId]
    );
  }

  /**
   * 전체 통계 요약
   */
  async getUserSummary(userId) {
    const user = await this.get('SELECT * FROM users WHERE id = ?', [userId]);

    const recentStats = await this.all(
      `SELECT
        SUM(english_messages) as total_english,
        SUM(korean_messages) as total_korean,
        SUM(mixed_messages) as total_mixed,
        SUM(total_words) as total_words,
        SUM(study_time_minutes) as total_study_time
       FROM learning_stats
       WHERE user_id = ?`,
      [userId]
    );

    return {
      user,
      stats: recentStats[0] || {}
    };
  }

  /**
   * 세션 시작
   */
  async startSession(userId, sessionId) {
    return await this.run(
      'INSERT INTO sessions (user_id, session_id) VALUES (?, ?)',
      [userId, sessionId]
    );
  }

  /**
   * 세션 종료
   */
  async endSession(sessionId, messageCount, englishPercentage) {
    return await this.run(
      `UPDATE sessions
       SET end_time = CURRENT_TIMESTAMP,
           message_count = ?,
           english_percentage = ?
       WHERE session_id = ?`,
      [messageCount, englishPercentage, sessionId]
    );
  }

  /**
   * 데이터베이스 연결 종료
   */
  close() {
    return new Promise((resolve, reject) => {
      if (this.db) {
        this.db.close((err) => {
          if (err) {
            console.error('❌ Error closing database:', err.message);
            reject(err);
          } else {
            console.log('✅ Database connection closed');
            resolve();
          }
        });
      } else {
        resolve();
      }
    });
  }

  /**
   * Phase 5.1: Error Pattern 저장
   */
  async saveErrorPattern(userId, errorData, conversationId = null) {
    const {
      error_type,
      original_phrase,
      corrected_phrase,
      explanation,
      context
    } = errorData;

    // 동일한 실수 패턴이 이미 있는지 확인
    const existing = await this.get(
      `SELECT * FROM error_patterns
       WHERE user_id = ? AND original_phrase = ? AND corrected_phrase = ?`,
      [userId, original_phrase, corrected_phrase]
    );

    if (existing) {
      // 이미 있으면 발생 횟수만 증가 (복습 필요 표시)
      await this.run(
        `UPDATE error_patterns
         SET first_occurrence = ?, context = ?
         WHERE id = ?`,
        [new Date().toISOString(), context, existing.id]
      );
      return existing.id;
    } else {
      // 새로운 실수 패턴 저장
      const result = await this.run(
        `INSERT INTO error_patterns
         (user_id, error_type, original_phrase, corrected_phrase, explanation, context, conversation_id)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [userId, error_type, original_phrase, corrected_phrase, explanation, context, conversationId]
      );
      return result.lastID;
    }
  }

  /**
   * Phase 5.3: 복습이 필요한 Error Pattern 조회
   */
  async getErrorPatternsForReview(userId) {
    const now = new Date().toISOString();
    return await this.all(
      `SELECT * FROM error_patterns
       WHERE user_id = ?
       AND status != 'mastered'
       AND (next_review_date IS NULL OR next_review_date <= ?)
       ORDER BY mastery_level ASC, first_occurrence ASC
       LIMIT 5`,
      [userId, now]
    );
  }

  /**
   * Phase 5.5: Mastery Level 업데이트
   */
  async updateErrorPatternMastery(errorPatternId, isCorrect) {
    const pattern = await this.get(
      'SELECT * FROM error_patterns WHERE id = ?',
      [errorPatternId]
    );

    if (!pattern) return;

    let newMasteryLevel = pattern.mastery_level;
    let newStatus = pattern.status;

    if (isCorrect) {
      // 맞았을 때
      newMasteryLevel = Math.min(5, pattern.mastery_level + 1);

      if (newMasteryLevel >= 5) {
        newStatus = 'mastered';
      } else {
        newStatus = 'reviewing';
      }
    } else {
      // 틀렸을 때 - 다시 처음부터
      newMasteryLevel = Math.max(0, pattern.mastery_level - 2);
      newStatus = 'learning';
    }

    // 다음 복습 날짜 계산 (SM-2 알고리즘 간소화)
    const intervals = [1, 3, 7, 14, 30]; // 일 단위
    const intervalIndex = Math.min(pattern.review_count, intervals.length - 1);
    const nextReviewDate = new Date();
    nextReviewDate.setDate(nextReviewDate.getDate() + intervals[intervalIndex]);

    await this.run(
      `UPDATE error_patterns
       SET mastery_level = ?,
           status = ?,
           last_reviewed = CURRENT_TIMESTAMP,
           next_review_date = ?,
           review_count = review_count + 1
       WHERE id = ?`,
      [newMasteryLevel, newStatus, nextReviewDate.toISOString(), errorPatternId]
    );
  }

  /**
   * Phase 5.1: 사용자의 모든 Error Pattern 조회
   */
  async getUserErrorPatterns(userId, status = null) {
    let sql = 'SELECT * FROM error_patterns WHERE user_id = ?';
    const params = [userId];

    if (status) {
      sql += ' AND status = ?';
      params.push(status);
    }

    sql += ' ORDER BY first_occurrence DESC';

    return await this.all(sql, params);
  }

  /**
   * 데이터베이스 초기화 (테스트용)
   */
  async reset() {
    const tables = ['users', 'conversations', 'learning_stats', 'sessions', 'error_patterns'];
    for (const table of tables) {
      await this.run(`DELETE FROM ${table}`);
    }
    console.log('✅ Database reset complete');
  }
}

module.exports = DatabaseService;
