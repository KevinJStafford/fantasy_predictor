"""League fixture lists must stay scoped to that league's competition."""
from datetime import datetime

from config import app, db
from models import Fixture, League, LeagueMembership, User
from tests.conftest import auth_headers


def _add_fixture(*, competition, home, away, round_number=17, day=24):
    fixture = Fixture(
        competition_slug=competition,
        fixture_round=round_number,
        fixture_date=datetime(2026, 11, day, 19, 45, 0),
        fixture_home_team=home,
        fixture_away_team=away,
        is_completed=False,
    )
    db.session.add(fixture)
    return fixture


def _eng1_league_setup():
    user = User(email='epl-admin@smoke.test')
    user.password_hash = 'password'
    db.session.add(user)
    db.session.flush()
    league = League(
        name='Premier League Smoke',
        invite_code='EPL17',
        created_by=user.id,
        competition_slug='eng.1',
    )
    db.session.add(league)
    db.session.flush()
    db.session.add(LeagueMembership(
        user_id=user.id,
        league_id=league.id,
        display_name='epl_admin',
        role='admin',
    ))
    _add_fixture(competition='eng.1', home='Aston Villa FC', away='Leeds United FC', day=26)
    _add_fixture(competition='eng.2', home='Bristol City FC', away='Wrexham AFC', day=24)
    _add_fixture(competition='eng.2', home='Norwich City FC', away='Queens Park Rangers FC', day=24)
    db.session.commit()
    return user.id, league.id


def test_week_fixtures_with_league_id_exclude_other_competitions(client):
    with app.app_context():
        user_id, league_id = _eng1_league_setup()
        headers = auth_headers(user_id)

    response = client.get(
        f'/api/v1/fixtures/17?league_id={league_id}&include=form',
        headers=headers,
    )
    assert response.status_code == 200
    homes = {row['fixture_home_team'] for row in response.get_json()}
    assert homes == {'Aston Villa FC'}


def test_current_round_with_league_id_exclude_other_competitions(client):
    with app.app_context():
        user_id, league_id = _eng1_league_setup()
        headers = auth_headers(user_id)

    response = client.get(
        f'/api/v1/fixtures/current-round?league_id={league_id}&include=fixtures,form',
        headers=headers,
    )
    assert response.status_code == 200
    body = response.get_json()
    homes = {row['fixture_home_team'] for row in body['fixtures']}
    assert homes == {'Aston Villa FC'}


def test_league_id_overrides_mismatched_competition_param(client):
    with app.app_context():
        user_id, league_id = _eng1_league_setup()
        headers = auth_headers(user_id)

    response = client.get(
        f'/api/v1/fixtures/17?competition=eng.2&league_id={league_id}&include=form',
        headers=headers,
    )
    assert response.status_code == 200
    homes = {row['fixture_home_team'] for row in response.get_json()}
    assert homes == {'Aston Villa FC'}


def test_explicit_competition_still_filters_without_league_id(client):
    with app.app_context():
        _eng1_league_setup()

    response = client.get('/api/v1/fixtures/17?competition=eng.1')
    assert response.status_code == 200
    homes = {row['fixture_home_team'] for row in response.get_json()}
    assert homes == {'Aston Villa FC'}


def test_rounds_with_league_id_exclude_other_competitions(client):
    with app.app_context():
        user_id, league_id = _eng1_league_setup()
        _add_fixture(
            competition='eng.2',
            home='Stoke City FC',
            away='Millwall FC',
            round_number=18,
            day=28,
        )
        db.session.commit()
        headers = auth_headers(user_id)

    response = client.get(
        f'/api/v1/fixtures/rounds?league_id={league_id}',
        headers=headers,
    )
    assert response.status_code == 200
    assert response.get_json()['rounds'] == [17]
