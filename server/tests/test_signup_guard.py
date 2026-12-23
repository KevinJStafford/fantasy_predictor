"""Signup rejects bot-like Gmail aliases, honeypots, and duplicate inbox aliases."""
from signup_guard import canonical_email, looks_like_bot_email, reset_rate_limit_for_tests


def _signup(client, email, password='password', **extra):
    payload = {
        'email': email,
        'password': password,
        'confirm_password': password,
    }
    payload.update(extra)
    return client.post('/api/v1/users', json=payload)


def test_real_signup_still_works(client):
    reset_rate_limit_for_tests()
    resp = _signup(client, 'alex.smith@example.com')
    assert resp.status_code == 201
    assert resp.get_json()['user']['email'] == 'alex.smith@example.com'


def test_normal_gmail_with_one_dot_is_allowed(client):
    resp = _signup(client, 'shaleya.solomon@gmail.com')
    assert resp.status_code == 201


def test_bot_gmail_with_many_dots_is_rejected(client):
    resp = _signup(client, 'x.i.p.umu.q.o.qa.g.89@gmail.com')
    assert resp.status_code == 400
    assert 'valid email' in resp.get_json()['error'].lower()


def test_honeypot_blocks_signup(client):
    resp = _signup(client, 'botcheck@example.com', website='https://spam.test')
    assert resp.status_code == 400


def test_gmail_dot_alias_cannot_create_second_account(client):
    first = _signup(client, 'kevin.stafford@gmail.com')
    assert first.status_code == 201
    second = _signup(client, 'kevinstafford@gmail.com')
    assert second.status_code == 400
    assert 'already exists' in second.get_json()['error'].lower()


def test_gmail_plus_tag_can_create_separate_account(client):
    first = _signup(client, 'kevin.stafford@gmail.com')
    assert first.status_code == 201
    tagged = _signup(client, 'kevin.stafford+league@gmail.com')
    assert tagged.status_code == 201
    dotted_tag = _signup(client, 'kevinstafford+league@gmail.com')
    assert dotted_tag.status_code == 400
    assert 'already exists' in dotted_tag.get_json()['error'].lower()


def test_invalid_email_is_rejected(client):
    resp = _signup(client, 'not-an-email')
    assert resp.status_code == 400


def test_short_password_is_rejected(client):
    resp = _signup(client, 'shortpw@example.com', password='123')
    assert resp.status_code == 400


def test_bot_email_helpers():
    assert looks_like_bot_email('b.i.vo.po.g.o.44.5@gmail.com')
    assert not looks_like_bot_email('aliciam.manzione@gmail.com')
    assert not looks_like_bot_email('jack.culpan@beehiiv.com')
    assert canonical_email('A.B+tag@googlemail.com') == 'ab+tag@gmail.com'
