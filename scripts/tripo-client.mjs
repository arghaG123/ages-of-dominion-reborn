import fs from 'fs';
import path from 'path';

function getApiKey() {
  if (process.env.TRIPO_API_KEY) return process.env.TRIPO_API_KEY.trim();
  if (fs.existsSync('.env')) {
    const content = fs.readFileSync('.env', 'utf8');
    const match = content.match(/TRIPO_API_KEY=(.+)/);
    if (match) return match[1].trim();
  }
  throw new Error('TRIPO_API_KEY not found in environment or .env file');
}

export async function checkBalance() {
  const apiKey = getApiKey();
  const res = await fetch('https://openapi.tripo3d.ai/v3/account/balance', {
    headers: { 'Authorization': `Bearer ${apiKey}` }
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Tripo API Error (${res.status}): ${errText}`);
  }
  const data = await res.json();
  return data.data; // { balance, frozen }
}

export async function generateFromText({ prompt, model = 'v3.1-20260211', faceLimit = 5000 }) {
  const apiKey = getApiKey();
  const res = await fetch('https://openapi.tripo3d.ai/v3/generation/text-to-model', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      prompt,
      model,
      face_limit: faceLimit
    })
  });
  const data = await res.json();
  if (data.code !== 0) throw new Error(`Tripo generate failed: ${data.message || JSON.stringify(data)}`);
  return data.data.task_id;
}

export async function pollTask(taskId, onProgress = null) {
  const apiKey = getApiKey();
  const start = Date.now();
  while (true) {
    const res = await fetch(`https://openapi.tripo3d.ai/v3/tasks/${taskId}`, {
      headers: { 'Authorization': `Bearer ${apiKey}` }
    });
    const data = await res.json();
    if (data.code !== 0) throw new Error(`Task query error: ${data.message}`);
    const task = data.data;
    if (onProgress) onProgress(task.status, task.progress || 0);

    if (task.status === 'success') {
      return task.output; // contains model_url (GLB)
    }
    if (task.status === 'failed' || task.status === 'cancelled') {
      throw new Error(`Tripo task ended with status: ${task.status}`);
    }
    if (Date.now() - start > 600000) { // 10 min timeout
      throw new Error('Task timed out after 10 minutes');
    }
    await new Promise(r => setTimeout(r, 4000));
  }
}

// CLI handler
if (process.argv[1] && process.argv[1].endsWith('tripo-client.mjs')) {
  const cmd = process.argv[2] || 'balance';
  if (cmd === 'balance') {
    checkBalance()
      .then(b => {
        console.log('✅ Tripo 3D Connected Successfully!');
        console.log(`Available Balance: ${b.balance}`);
        console.log(`Frozen Balance:    ${b.frozen}`);
      })
      .catch(err => {
        console.error('❌ Connection failed:', err.message);
      });
  }
}
