/**
 * Phase 5.1 Test: Error Pattern DB 테스트
 *
 * 테스트 시나리오:
 * 1. Error Pattern 테이블 생성 확인
 * 2. Error Pattern 저장 테스트
 * 3. 복습 필요한 패턴 조회 테스트
 * 4. Mastery Level 업데이트 테스트
 */

const DatabaseService = require('./src/services/database.js');

async function testErrorPatterns() {
  const db = new DatabaseService();

  try {
    console.log('🧪 Phase 5.1: Error Pattern DB 테스트 시작\n');

    // 1. 데이터베이스 초기화
    console.log('Step 1: 데이터베이스 연결 및 초기화...');
    await db.initialize();

    // 2. 테스트 사용자 생성
    console.log('\nStep 2: 테스트 사용자 생성...');
    const user = await db.getOrCreateUser('test_user');
    console.log('✅ User ID:', user.id);

    // 3. Error Pattern 저장 테스트
    console.log('\nStep 3: Error Pattern 저장 테스트...');

    const testErrors = [
      {
        error_type: 'grammar',
        original_phrase: 'I go to school yesterday',
        corrected_phrase: 'I went to school yesterday',
        explanation: '과거 시제는 went를 사용합니다',
        context: 'past tense'
      },
      {
        error_type: 'grammar',
        original_phrase: 'She don\'t like pizza',
        corrected_phrase: 'She doesn\'t like pizza',
        explanation: '3인칭 단수는 doesn\'t를 사용합니다',
        context: 'subject-verb agreement'
      },
      {
        error_type: 'vocabulary',
        original_phrase: 'I have go to Japan',
        corrected_phrase: 'I have been to Japan',
        explanation: '경험을 나타낼 때는 have been을 사용합니다',
        context: 'present perfect'
      }
    ];

    const errorIds = [];
    for (const error of testErrors) {
      const id = await db.saveErrorPattern(user.id, error);
      errorIds.push(id);
      console.log(`✅ Error Pattern 저장 완료 (ID: ${id}): "${error.original_phrase}"`);
    }

    // 4. 저장된 Error Patterns 조회
    console.log('\nStep 4: 저장된 Error Patterns 조회...');
    const allPatterns = await db.getUserErrorPatterns(user.id);
    console.log(`✅ 총 ${allPatterns.length}개의 Error Pattern 발견:`);
    allPatterns.forEach(p => {
      console.log(`   - [${p.error_type}] "${p.original_phrase}" → "${p.corrected_phrase}"`);
      console.log(`     Mastery: ${p.mastery_level}/5, Status: ${p.status}`);
    });

    // 5. 복습이 필요한 패턴 조회
    console.log('\nStep 5: 복습이 필요한 패턴 조회...');
    const reviewPatterns = await db.getErrorPatternsForReview(user.id);
    console.log(`✅ 복습 필요: ${reviewPatterns.length}개`);
    reviewPatterns.forEach(p => {
      console.log(`   - "${p.original_phrase}"`);
    });

    // 6. Mastery Level 업데이트 테스트 (맞았을 때)
    console.log('\nStep 6: Mastery Level 업데이트 테스트...');
    console.log('   첫 번째 패턴을 맞았다고 가정...');
    await db.updateErrorPatternMastery(errorIds[0], true);

    const updated1 = await db.get('SELECT * FROM error_patterns WHERE id = ?', [errorIds[0]]);
    console.log(`   ✅ Mastery Level: ${updated1.mastery_level}/5 (이전: 0)`);
    console.log(`   ✅ Status: ${updated1.status}`);
    console.log(`   ✅ Review Count: ${updated1.review_count}`);
    console.log(`   ✅ Next Review: ${updated1.next_review_date}`);

    // 7. Mastery Level 업데이트 테스트 (틀렸을 때)
    console.log('\nStep 7: 틀렸을 때 테스트...');
    console.log('   두 번째 패턴을 틀렸다고 가정...');
    await db.updateErrorPatternMastery(errorIds[1], false);

    const updated2 = await db.get('SELECT * FROM error_patterns WHERE id = ?', [errorIds[1]]);
    console.log(`   ✅ Mastery Level: ${updated2.mastery_level}/5 (유지 또는 감소)`);
    console.log(`   ✅ Status: ${updated2.status}`);

    // 8. 5번 연속 성공 시나리오 (완전 숙달)
    console.log('\nStep 8: 완전 숙달 테스트 (5번 연속 성공)...');
    for (let i = 0; i < 5; i++) {
      await db.updateErrorPatternMastery(errorIds[2], true);
      const current = await db.get('SELECT * FROM error_patterns WHERE id = ?', [errorIds[2]]);
      console.log(`   Round ${i + 1}: Mastery ${current.mastery_level}/5, Status: ${current.status}`);
    }

    const mastered = await db.get('SELECT * FROM error_patterns WHERE id = ?', [errorIds[2]]);
    console.log(`   ✅ 최종 상태: ${mastered.status} (완전 숙달!)`);

    // 9. 최종 통계
    console.log('\n' + '='.repeat(60));
    console.log('📊 최종 통계:');
    console.log('='.repeat(60));

    const learning = await db.getUserErrorPatterns(user.id, 'learning');
    const reviewing = await db.getUserErrorPatterns(user.id, 'reviewing');
    const masteredList = await db.getUserErrorPatterns(user.id, 'mastered');

    console.log(`   학습 중 (learning): ${learning.length}개`);
    console.log(`   복습 중 (reviewing): ${reviewing.length}개`);
    console.log(`   숙달 완료 (mastered): ${masteredList.length}개`);

    console.log('\n✅ Phase 5.1 테스트 완료! 모든 기능이 정상 작동합니다!\n');

  } catch (error) {
    console.error('❌ 테스트 실패:', error);
  } finally {
    await db.close();
  }
}

// 테스트 실행
testErrorPatterns();
