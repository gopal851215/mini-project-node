const express = require('express');
const app = express();
const userModel = require('./models/user');
const postModel = require('./models/post');   // ✅ added (required)
const cookieParser = require('cookie-parser');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');

app.set("view engine" ,"ejs");
app.use(express.json());
app.use(express.urlencoded({extended:true}));
app.use(cookieParser());  

app.get('/', (req, res) => {
    res.render('index');
});

app.post('/register', async (req, res) => {
    try {
        const { username, name, age, email, password } = req.body;

        const existingUser = await userModel.findOne({ email });
        if (existingUser) {
            return res.status(400).send("User already exists");
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const newUser = await userModel.create({
            username,
            name,
            age,
            email,
            password: hashedPassword
        });

        const token = jwt.sign(
            { userId: newUser._id },
            'secretkey',
            { expiresIn: '1h' }
        );

        res.cookie('token', token, { httpOnly: true });

        res.render("registersuccessful");

    } catch (error) {
        console.log(error);
        res.status(500).send("Something went wrong");
    }
});

app.get('/login', (req, res) => {
    res.render('login');
});

app.post('/login', async (req, res) => {
    const { email, password } = req.body;
    const user = await userModel.findOne({ email });

    if (!user) {
        return res.send("User not found");
    }   

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
        return res.send("Invalid password");
    }

    const token = jwt.sign(
        { userId: user._id },
        'secretkey',
        { expiresIn: '1h' }
    );

    res.cookie('token', token, { httpOnly: true });
    res.redirect("/profile");
});

app.get('/logout', (req, res) => {
    res.clearCookie('token');
    res.redirect("/login");
});

function isLoggedIn(req, res, next) {
    const token = req.cookies.token;
    if (!token) {
        return res.redirect("/login");
    }
    try {
        const decoded = jwt.verify(token, 'secretkey');
        req.userId = decoded.userId;
        next();
    }
    catch (error) {
        console.log(error);
        res.clearCookie('token');
        return res.redirect("/login");
    }
};

/* ✅ FIXED PROFILE ROUTE */
app.get("/profile", isLoggedIn, async (req, res) => {

 let user = await userModel.findById(req.userId).populate("posts");
 res.render("profile", { user });
});


/* ✅ FIXED POST ROUTE */
app.post('/post', isLoggedIn, async (req, res) => {

    const user = await userModel.findById(req.userId);

    const post = await postModel.create({
        user: user._id,
        content: req.body.content
    });

    user.posts.push(post._id);
    await user.save();

    res.redirect("/profile");
});
app.post("/like/:id", isLoggedIn, async (req, res) => {

    const post = await postModel.findById(req.params.id);

    const userId = req.userId;

    const index = post.likes.indexOf(userId);

    if (index === -1) {
        post.likes.push(userId);
    } else {
        post.likes.splice(index, 1);
    }

    await post.save();

    res.redirect("/profile");
});

app.get("/edit/:id", isLoggedIn, async (req, res) => {

    const post = await postModel.findById(req.params.id);

    res.render("edit", { post });
});

app.post("/edit/:id", isLoggedIn, async (req, res) => {

    await postModel.findByIdAndUpdate(req.params.id, {
        content: req.body.content
    });

    res.redirect("/profile");
});


const port = 5000;
app.listen(port, () => {
  console.log(`Example app listening on port ${port}`);
});
