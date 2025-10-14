/**
 * Database Service Test Script
 * 데이터베이스 기능 테스트
 */

const DatabaseService = require('./src/services/database.js');

async function testDatabase() {
  console.log('🔍 Starting Database Test...\n');

  const db = new DatabaseService();

  try {
    // 1. 데이터베이스 초기화
    console.log('1️⃣ Initializing database...');
    await db.initialize();
    console.log('✅ Database initialized\n');

    // 2. 사용자 생성
    console.log('2️⃣ Creating test user...');
    const user = await db.getOrCreateUser('test_user');
    console.log('✅ User created:', user);
    console.log(`   - ID: ${user.id}`);
    console.log(`   - Username: ${user.username}`);
    console.log(`   - Created at: ${user.created_at}\n`);

    // 3. 세션 시작
    console.log('3️⃣ Starting session...');
    const sessionId = `session_${Date.now()}`;
    await db.startSession(user.id, sessionId);
    console.log('✅ Session started:', sessionId, '\n');

    // 4. 대화 메시지 저장 (영어)
    console.log('4️⃣ Saving English message...');
    await db.saveMessage(
      user.id,
      'user',
      'Hello! How are you today?',
      'english',
      sessionId
    );
    console.log('✅ English message saved\n');

    // 5. 대화 메시지 저장 (한국어)
    console.log('5️⃣ Saving Korean message...');
    await db.saveMessage(
      user.id,
      'assistant',
      '안녕하세요! 잘 지내고 있어요.',
      'korean',
      sessionId
    );
    console.log('✅ Korean message saved\n');

    // 6. 대화 메시지 저장 (혼합)
    console.log('6️⃣ Saving mixed message...');
    await db.saveMessage(
      user.id,
      'user',
      'I like 김치! It\'s delicious.',
      'mixed',
      sessionId
    );
    console.log('✅ Mixed message saved\n');

    // 7. 최근 메시지 조회
    console.log('7️⃣ Retrieving recent messages...');
    const messages = await db.getRecentMessages(user.id, 10);
    console.log(`✅ Found ${messages.length} messages:`);
    messages.reverse().forEach((msg, index) => {
      console.log(`   ${index + 1}. [${msg.role}] ${msg.content.substring(0, 50)}... (${msg.language})`);
    });
    console.log('');

    // 8. 학습 통계 조회
    console.log('8️⃣ Retrieving learning stats...');
    const stats = await db.getLearningStats(user.id, 7);
    console.log(`✅ Found ${stats.length} days of stats:`);
    stats.forEach((stat) => {
      console.log(`   - ${stat.date}: English=${stat.english_messages}, Korean=${stat.korean_messages}, Mixed=${stat.mixed_messages}`);
    });
    console.log('');

    // 9. 사용자 요약 조회
    console.log('9️⃣ Retrieving user summary...');
    const summary = await db.getUserSummary(user.id);
    console.log('✅ User summary:');
    console.log(`   - Total messages: ${summary.user.total_messages}`);
    console.log(`   - Total English: ${summary.stats.total_english || 0}`);
    console.log(`   - Total Korean: ${summary.stats.total_korean || 0}`);
    console.log(`   - Total Mixed: ${summary.stats.total_mixed || 0}`);
    console.log('');

    // 10. 세션 종료
    console.log('🔟 Ending session...');
    await db.endSession(sessionId, messages.length, 66.7);
    console.log('✅ Session ended\n');

    // 모든 테스트 완료
    console.log('🎉 All tests passed!\n');

    // 데이터베이스 연결 종료
    await db.close();

  } catch (error) {
    console.error('❌ Test failed:', error.message);
    console.error(error);
    await db.close();
    process.exit(1);
  }
}

// 테스트 실행
testDatabase();
