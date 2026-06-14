pipeline {
  agent any
  stages {
    stage('Compila Back') { steps { bat 'node --check server.js' } }
    stage('Compila Front') { steps { bat 'node --check public/app.js' } }
    stage('Executa Testes') { steps { bat 'npm test' } }
    stage('Publica') { steps { archiveArtifacts artifacts: 'public/**,server.js,lib/**,package.json', fingerprint: true } }
  }
}
