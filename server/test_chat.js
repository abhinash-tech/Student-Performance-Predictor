
async function testChat() {
  try {
    // 1. Test Student
    const logStu = await fetch('http://127.0.0.1:5000/api/auth/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'Q08', password: 'Student@123', role: 'student' })
    }).then(r => r.json());
    
    if (logStu.token) {
      const chatStu = await fetch('http://127.0.0.1:5000/api/chat', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + logStu.token },
        body: JSON.stringify({ message: 'What is my attendance?' })
      }).then(r => r.json());
      console.log('Student:', chatStu);
    } else {
      console.error('Student login failed:', logStu);
    }

    // 2. Test Faculty
    const logFac = await fetch('http://127.0.0.1:5000/api/auth/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'faculty@college.edu', password: 'Fac@123', role: 'faculty' })
    }).then(r => r.json());

    if (logFac.token) {
      const chatFac = await fetch('http://127.0.0.1:5000/api/chat', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + logFac.token },
        body: JSON.stringify({ message: 'who is high risk' })
      }).then(r => r.json());
      console.log('Faculty:', chatFac);
    } else {
      console.error('Faculty login failed:', logFac);
    }

    // 3. Test Admin
    const logAdm = await fetch('http://127.0.0.1:5000/api/auth/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'Admin@123', role: 'admin' })
    }).then(r => r.json());

    if (logAdm.user && logAdm.user.token) {
      const chatAdm = await fetch('http://127.0.0.1:5000/api/chat', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + logAdm.user.token },
        body: JSON.stringify({ message: 'how many high risk?' })
      }).then(r => r.json());
      console.log('Admin Reply:', chatAdm.reply);
    } else if (logAdm.token) {
        const chatAdm = await fetch('http://127.0.0.1:5000/api/chat', {
          method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + logAdm.token },
          body: JSON.stringify({ message: 'how many high risk?' })
        }).then(r => r.json());
        console.log('Admin Reply:', chatAdm.reply);
    } else {
        console.error('Admin login failed:', logAdm);
    }

  } catch(e) {
    console.error('Test Error:', e);
  }
}

testChat();
