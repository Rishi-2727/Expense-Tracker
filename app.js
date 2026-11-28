const express = require('express');
const app = express();
require('dotenv').config();
const expressSession = require('express-session');
const MongoStore = require('connect-mongo');
const flash = require('connect-flash');
require('./configuration/mongoose');
const userModel = require('./models/user');
const postModel = require('./models/post');
const path = require('path');
const cookieParser = require('cookie-parser');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

app.set('trust proxy', 1);
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

app.use(expressSession({
    secret: process.env.SESSION_SECRET,
    saveUninitialized: false,
    resave: false,
    store: MongoStore.create({ mongoUrl: process.env.MONGODB_URI }),
}));
app.use(flash());

function signToken(user) {
    return jwt.sign({ email: user.email, userid: user._id }, process.env.JWT_SECRET);
}

function isLoggedIn(req, res, next) {
    const token = req.cookies.token;
    if (!token) return res.redirect('/');
    jwt.verify(token, process.env.JWT_SECRET, (err, decoded) => {
        if (err) return res.redirect('/');
        req.userdata = decoded;
        next();
    });
}

app.get('/', (req, res) => {
    const message = req.flash('success');
    const failuremessage = req.flash('failed');
    const failureReg = req.flash('cnregister');
    res.render('login', { message, failuremessage, failureReg });
});

app.get('/create', (req, res) => {
    res.render('create');
});

app.post('/register', async (req, res) => {
    try {
        const { email, password } = req.body;
        const existing = await userModel.findOne({ email });
        if (existing) {
            req.flash('cnregister', 'User Already Registered! You can Login');
            return res.redirect('/');
        }
        const hash = await bcrypt.hash(password, 10);
        const createdUser = await userModel.create({ email, password: hash });
        res.cookie('token', signToken(createdUser), { httpOnly: true });
        req.flash('success', 'Created Successfully! You can now Login');
        res.redirect('/');
    } catch (err) {
        console.error('register error:', err.message);
        res.status(500).send('Something went wrong. Please try again.');
    }
});

app.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        const user = await userModel.findOne({ email });
        if (!user) {
            req.flash('failed', 'Invalid E-mail address or Password');
            return res.redirect('/');
        }
        const ok = await bcrypt.compare(password, user.password);
        if (!ok) {
            req.flash('failed', 'Invalid E-mail address or Password');
            return res.redirect('/');
        }
        res.cookie('token', signToken(user), { httpOnly: true });
        res.redirect('/view');
    } catch (err) {
        console.error('login error:', err.message);
        res.status(500).send('Something went wrong. Please try again.');
    }
});

app.get('/logout', (req, res) => {
    res.clearCookie('token');
    res.redirect('/');
});

app.get('/view', isLoggedIn, async (req, res) => {
    try {
        const user = await userModel.findOne({ email: req.userdata.email }).populate('posts');
        res.render('read', { user });
    } catch (err) {
        console.error('view error:', err.message);
        res.status(500).send('Something went wrong.');
    }
});

app.get('/show', isLoggedIn, (req, res) => {
    res.render('show');
});

app.get('/edit/:id', isLoggedIn, async (req, res) => {
    try {
        const getpost = await postModel.findOne({ _id: req.params.id, user: req.userdata.userid });
        if (!getpost) return res.redirect('/view');
        res.render('edit', { getpost });
    } catch (err) {
        console.error('edit error:', err.message);
        res.redirect('/view');
    }
});

app.post('/update/:id', isLoggedIn, async (req, res) => {
    try {
        const { title, content } = req.body;
        await postModel.findOneAndUpdate(
            { _id: req.params.id, user: req.userdata.userid },
            { title, content }
        );
        res.redirect('/view');
    } catch (err) {
        console.error('update error:', err.message);
        res.redirect('/view');
    }
});

app.get('/delete/:id', isLoggedIn, async (req, res) => {
    try {
        await postModel.findOneAndDelete({ _id: req.params.id, user: req.userdata.userid });
        res.redirect('/view');
    } catch (err) {
        console.error('delete error:', err.message);
        res.redirect('/view');
    }
});

app.post('/createhisaab', isLoggedIn, async (req, res) => {
    try {
        const user = await userModel.findOne({ email: req.userdata.email });
        const createdhisaab = await postModel.create({
            user: user._id,
            title: req.body.title,
            content: req.body.content,
        });
        user.posts.push(createdhisaab._id);
        await user.save();
        res.redirect('/view');
    } catch (err) {
        console.error('createhisaab error:', err.message);
        res.status(500).send('Something went wrong.');
    }
});

if (require.main === module) {
    app.listen(process.env.PORT || 3000);
}
module.exports = app;