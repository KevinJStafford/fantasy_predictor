"""Profile pictures stay with the account, not on the app server's disk."""
import io

from config import app, db
from models import UserAvatar


JPEG = b'\xff\xd8\xff\xd9'
PNG = b'\x89PNG\r\n\x1a\n'


def _signup(client, email, password='password'):
    return client.post('/api/v1/starting-eleven/signup', json={
        'email': email,
        'password': password,
        'confirm_password': password,
    })


def _auth(resp):
    token = resp.get_json()['token']
    if isinstance(token, bytes):
        token = token.decode('utf-8')
    return {'Authorization': f'Bearer {token}'}


def _upload(client, headers, payload=JPEG, filename='me.jpg'):
    return client.post(
        '/api/v1/users/me/avatar',
        data={'avatar': (io.BytesIO(payload), filename)},
        headers=headers,
        content_type='multipart/form-data',
    )


def test_avatar_survives_a_later_login(client):
    headers = _auth(_signup(client, 'photo@smoke.test'))
    uploaded = _upload(client, headers)
    assert uploaded.status_code == 200
    body = uploaded.get_json()
    avatar_url = body['user']['avatar_url']
    assert avatar_url.startswith('/api/v1/avatars/')

    image = client.get(avatar_url)
    assert image.status_code == 200
    assert image.data == JPEG
    assert image.mimetype == 'image/jpeg'

    logged_in = client.post('/api/v1/login', json={
        'email': 'photo@smoke.test',
        'password': 'password',
    })
    assert logged_in.status_code == 200
    assert logged_in.get_json()['user']['avatar_url'] == avatar_url

    again = client.get(logged_in.get_json()['user']['avatar_url'])
    assert again.status_code == 200
    assert again.data == JPEG

    with app.app_context():
        stored = UserAvatar.query.one()
        assert bytes(stored.image_bytes) == JPEG


def test_replacing_an_avatar_keeps_the_same_url(client):
    headers = _auth(_signup(client, 'replace@smoke.test'))
    first = _upload(client, headers)
    url = first.get_json()['user']['avatar_url']

    second = _upload(client, headers, payload=PNG, filename='me.png')
    assert second.status_code == 200
    assert second.get_json()['user']['avatar_url'] == url

    image = client.get(url)
    assert image.status_code == 200
    assert image.data == PNG
    assert image.mimetype == 'image/png'

    with app.app_context():
        assert UserAvatar.query.count() == 1


def test_avatar_upload_rejects_missing_auth_and_bad_files(client):
    anon = _upload(client, {})
    assert anon.status_code == 401

    headers = _auth(_signup(client, 'bad@smoke.test'))
    gif = _upload(client, headers, payload=b'GIF89a', filename='me.gif')
    assert gif.status_code == 400

    empty = _upload(client, headers, payload=b'', filename='me.jpg')
    assert empty.status_code == 400
