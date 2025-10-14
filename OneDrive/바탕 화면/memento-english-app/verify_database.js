/**
 * Database Verification Script
 * 실시간 데이터베이스 내용 확인
 */

const DatabaseService = require('./src/services/database.js');

async function verifyDatabase() {
  console.log('🔍 Verifying Database Contents...\n');

  const db = new DatabaseService();

  try {
    await db.initialize();

    // 1. 모든 사용자 조회
    console.log('👥 Users in database:');
    const users = await db.all('SELECT * FROM users');
    users.forEach(user => {
      console.log(`   - ID: ${user.id}, Username: ${user.username}`);
      console.log(`     Total Messages: ${user.total_messages}`);
      console.log(`     Last Active: ${user.last_active}\n`);
    });

    // 2. 모든 세션 조회
    console.log('📅 Sessions:');
    const sessions = await db.all('SELECT * FROM sessions ORDER BY start_time DESC LIMIT 5');
    sessions.forEach(session => {
      console.log(`   - Session: ${session.session_id}`);
      console.log(`     User ID: ${session.user_id}`);
      console.log(`     Start: ${session.start_time}`);
      console.log(`     End: ${session.end_time || 'Still active'}`);
      console.log(`     Messages: ${session.message_count}\n`);
    });

    // 3. 최근 대화 조회
    console.log('💬 Recent conversations:');
    const conversations = await db.all(
      'SELECT * FROM conversations ORDER BY timestamp DESC LIMIT 10'
    );

    if (conversations.length === 0) {
      console.log('   ⚠️  No conversations found yet. Try chatting in the app first!\n');
    } else {
      console.log(`   Found ${conversations.length} messages:\n`);
      conversations.reverse().forEach((msg, index) => {
        console.log(`   ${index + 1}. [${msg.role}] (${msg.language})`);
        console.log(`      "${msg.content.substring(0, 80)}..."`);
        console.log(`      Time: ${msg.timestamp}\n`);
      });
    }

    // 4. 학습 통계 조회
    console.log('📊 Learning Statistics:');
    const stats = await db.all(
      'SELECT * FROM learning_stats ORDER BY date DESC LIMIT 7'
    );

    if (stats.length === 0) {
      console.log('   ⚠️  No statistics yet.\n');
    } else {
      stats.forEach(stat => {
        console.log(`   - ${stat.date}:`);
        console.log(`     English: ${stat.english_messages}, Korean: ${stat.korean_messages}, Mixed: ${stat.mixed_messages}`);
      });
      console.log('');
    }

    // 5. 요약 정보
    console.log('📈 Summary:');
    console.log(`   Total Users: ${users.length}`);
    console.log(`   Total Sessions: ${sessions.length}`);
    console.log(`   Total Conversations: ${conversations.length}`);
    console.log('');

    console.log('✅ Database verification complete!\n');

    await db.close();

  } catch (error) {
    console.error('❌ Verification failed:', error.message);
    console.error(error);
    await db.close();
    process.exit(1);
  }
}

verifyDatabase();
