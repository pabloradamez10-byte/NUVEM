const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

// Configuração do upload
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => {
    const uniqueName = Date.now() + '-' + file.originalname;
    cb(null, uniqueName);
  }
});
const upload = multer({ storage });

app.use(express.static('public'));
app.use('/uploads', express.static('uploads'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Página inicial
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/index.html'));
});

// Upload de arquivo
app.post('/upload', upload.single('file'), (req, res) => {
  if (!req.file) {
    return res.status(400).send('Nenhum arquivo enviado');
  }
  res.redirect('/');
});

// Listar arquivos
app.get('/api/files', (req, res) => {
  fs.readdir('uploads/', (err, files) => {
    if (err) return res.status(500).json({ error: 'Erro ao listar arquivos' });
    const fileList = files.map(f => {
      const stats = fs.statSync('uploads/' + f);
      return {
        name: f,
        size: stats.size,
        uploaded: stats.mtime.toISOString()
      };
    });
    res.json(fileList);
  });
});

// Deletar arquivo
app.delete('/api/files/:name', (req, res) => {
  const filePath = 'uploads/' + req.params.name;
  fs.unlink(filePath, (err) => {
    if (err) return res.status(500).json({ error: 'Erro ao deletar' });
    res.json({ deleted: true });
  });
});

app.listen(PORT, () => {
  console.log(`NUVEM rodando em http://localhost:${PORT}`);
});
