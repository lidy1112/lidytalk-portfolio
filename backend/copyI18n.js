const fs = require('fs');
const path = require('path');

// 소스와 대상 디렉토리 경로
const sourceDir = path.join(__dirname, 'src', 'i18n');
const targetDir = path.join(__dirname, 'dist', 'i18n');

// 디렉토리가 존재하는지 확인하고 없으면 생성
function ensureDirectoryExistence(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
    console.log(`디렉토리 생성됨: ${dirPath}`);
  }
}

// 디렉토리 복사 함수
function copyDirectory(source, target) {
  ensureDirectoryExistence(target);
  
  const files = fs.readdirSync(source);
  
  files.forEach(file => {
    const sourcePath = path.join(source, file);
    const targetPath = path.join(target, file);
    
    const stats = fs.statSync(sourcePath);
    
    if (stats.isDirectory()) {
      copyDirectory(sourcePath, targetPath);
    } else {
      fs.copyFileSync(sourcePath, targetPath);
      console.log(`파일 복사됨: ${sourcePath} -> ${targetPath}`);
    }
  });
}

// 메인 실행 코드
try {
  if (!fs.existsSync(sourceDir)) {
    console.error(`소스 디렉토리가 존재하지 않습니다: ${sourceDir}`);
    process.exit(1);
  }
  
  // 디렉토리 복사 실행
  copyDirectory(sourceDir, targetDir);
  console.log('i18n 디렉토리 복사가 완료되었습니다.');
} catch (error) {
  console.error('오류 발생:', error);
  process.exit(1);
}
