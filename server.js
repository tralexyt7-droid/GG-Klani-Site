// server.js
const express = require('express');
const fs = require('fs');
const path = require('path');
const cors = require('cors');

const app = express();
const PORT = 3000;
const LOGS_DIR = path.join(__dirname, 'logs');
const USER_DB_PATH = path.join(__dirname, 'user_db.json');

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Log klasörünün varlığını kontrol et ve yoksa oluştur
if (!fs.existsSync(LOGS_DIR)) {
    fs.mkdirSync(LOGS_DIR);
    console.log(`'${LOGS_DIR}' klasörü oluşturuldu.`);
}

// Kullanıcı veritabanını yükle veya boş bir liste oluştur
let registeredUsers = [];
if (fs.existsSync(USER_DB_PATH)) {
    const data = fs.readFileSync(USER_DB_PATH, 'utf8');
    registeredUsers = JSON.parse(data);
    console.log(`Kayıtlı kullanıcı veritabanı yüklendi. Toplam ${registeredUsers.length} kullanıcı.`);
} else {
    // Başlangıç hardcode kullanıcıları ekle (simülasyon için)
    registeredUsers.push({ username: 'admin', email: 'admin@admin.com', password: '12345' });
    fs.writeFileSync(USER_DB_PATH, JSON.stringify(registeredUsers), 'utf8');
}

// --- API Endpoints ---

// Kullanıcı adı müsaitliğini kontrol etme
app.get('/api/check-username/:username', (req, res) => {
    const username = req.params.username.toLowerCase();
    const isAvailable = !registeredUsers.some(user => user.username === username);
    res.json({ available: isAvailable });
});

// Yeni kullanıcı kaydı endpoint'i
app.post('/api/signup', async (req, res) => {
    const { email, username, password } = req.body;
    const lowerUsername = username.toLowerCase();
    
    // Güvenlik: Sunucu tarafında tekrar kontrol et
    if (registeredUsers.some(user => user.username === lowerUsername)) {
        return res.status(409).json({ success: false, message: `Kullanıcı adı '${username}' zaten kayıtlı.` });
    }

    const timestamp = new Date();
    const formattedTimestamp = timestamp.toLocaleString('tr-TR');
    
    // Not Defteri Log İçeriği Formatı
    const logContent = 
`[GAME NAME (SİTEYE GİRİŞ YAPTIĞI AD)] ${username}
"username": "${username}",
"password": "${password}",
"email": "${email}",
"registration_date": "${formattedTimestamp}",
------------------------------------------
!!! UYARI: Şifreler gerçek sistemlerde Hash'lenmelidir.
`;

    // Log dosyasını oluşturma
    const logFileName = `${username}.txt`;
    const logFilePath = path.join(LOGS_DIR, logFileName);

    try {
        await fs.promises.writeFile(logFilePath, logContent, 'utf8');
        
        // Kullanıcıyı veritabanına ekle
        registeredUsers.push({ username: lowerUsername, email, password });
        fs.writeFileSync(USER_DB_PATH, JSON.stringify(registeredUsers), 'utf8');
        
        console.log(`Yeni kullanıcı logu başarıyla kaydedildi: ${logFileName}`);
        res.json({ success: true, message: 'Kayıt başarılı! Log sistemine eklendi.' });
    } catch (error) {
        console.error('Log dosyası yazılırken hata:', error);
        res.status(500).json({ success: false, message: 'Sunucu hatası: Kayıt başarısız oldu.' });
    }
});

// Giriş (Login) endpoint'i (Yeni kullanıcı kontrolü)
app.post('/api/login', (req, res) => {
    const { username, password } = req.body;
    const lowerUsername = username.toLowerCase();
    
    // Veritabanında kullanıcıyı ara ve şifreyi kontrol et
    const user = registeredUsers.find(
        user => user.username === lowerUsername
    );

    if (user && user.password === password) {
        // Şifre ve kullanıcı adı eşleşiyor
        console.log(`Kullanıcı giriş yaptı: ${username}`);
        res.json({ success: true, message: 'Giriş başarılı!', username: user.username });
    } else {
        // Hata
        res.status(401).json({ success: false, message: 'Kullanıcı adı veya şifre hatalı.' });
    }
});

// Ana sayfa yönlendirmesi
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Sunucuyu başlat
app.listen(PORT, () => {
    console.log(`-----------------------------------------------`);
    console.log(`✅ Server çalışıyor: http://localhost:${PORT}`);
    console.log(`🔑 Giriş Sayfası: http://localhost:${PORT}/login-page.html`);
    console.log(`-----------------------------------------------`);
});