const multer = require('multer');
const path = require('path');
const crypto = require('crypto');

// Disk storage
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, 'public/images/uploads'); // relative path
  },
  filename: function (req, file, cb) {
    crypto.randomBytes(12, (err, buffer) => {
      if (err) return cb(err);

      const uniqueName = buffer.toString('hex') + path.extname(file.originalname);
      cb(null, uniqueName);
    });
  }
});

const upload = multer({ storage: storage });

module.exports = upload;
