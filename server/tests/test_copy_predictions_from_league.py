"""Copy unlocked picks between leagues that share a competition."""
from datetime import datetime, timedelta, timezone

from config import app, db
from models import Fixture, Game, League, LeagueMembership, User
from tests.conftest import auth_headers


def _add_league(user_id, *, name, invite_code, competition_slug, display_name):
    league = League(
        name=name,
        invite_code=invite_code,
        created_by=user_id,
        competition_slug=competition_slug,
    )
    db.session.add(league)
    db.session.flush()
    db.session.add(LeagueMembership(
        user_id=user_id,
        league_id=league.id,
        display_name=display_name,
        role='admin',
    ))
    db.session.commit()
    return league.id


def _add_fixture(*, home, away, competition='ger.1', days=3, round_number=8):
    fixture = Fixture(
        fixture_round=round_number,
        fixture_date=datetime.now(timezone.utc) + timedelta(days=days),
        fixture_home_team=home,
        fixture_away_team=away,
        competition_slug=competition,
    )
    db.session.add(fixture)
    db.session.commit()
    return fixture


def _save_pick(client, headers, *, fixture_id, league_id, home, away):
    response = client.post(
        '/api/v1/predictions',
        headers=headers,
        json={
            'fixture_id': fixture_id,
            'league_id': league_id,
            'home_team_score': home,
            'away_team_score': away,
        },
    )
    assert response.status_code == 201
    return response


def test_copy_picks_from_same_competition_league(client, member_setup):
    with app.app_context():
        source_id = member_setup['league_id']
        target_id = _add_league(
            member_setup['user_id'],
            name='Office Bundesliga',
            invite_code='COPY01',
            competition_slug='ger.1',
            display_name='office_player',
        )
        fixture = _add_fixture(home='Bayern Munich', away='RB Leipzig')
        fixture_id = fixture.id

    _save_pick(
        client, member_setup['headers'],
        fixture_id=fixture_id, league_id=source_id, home=2, away=1,
    )

    response = client.post(
        f'/api/v1/leagues/{target_id}/predictions/copy-from',
        headers=member_setup['headers'],
        json={'source_league_id': source_id},
    )
    assert response.status_code == 200
    body = response.get_json()
    assert body['copied'] == 1
    assert body['updated'] == 0

    copied = client.get(
        f'/api/v1/predictions?league_id={target_id}',
        headers=member_setup['headers'],
    )
    assert copied.status_code == 200
    preds = copied.get_json()['predictions']
    assert len(preds) == 1
    assert preds[0]['home_team_score'] == 2
    assert preds[0]['away_team_score'] == 1

    source = client.get(
        f'/api/v1/predictions?league_id={source_id}',
        headers=member_setup['headers'],
    )
    assert source.get_json()['predictions'][0]['home_team_score'] == 2


def test_copy_overwrites_unlocked_target_picks(client, member_setup):
    with app.app_context():
        source_id = member_setup['league_id']
        target_id = _add_league(
            member_setup['user_id'],
            name='Friends Bundesliga',
            invite_code='COPY02',
            competition_slug='ger.1',
            display_name='friends_player',
        )
        fixture = _add_fixture(home='Borussia Dortmund', away='Bayer Leverkusen')
        fixture_id = fixture.id

    _save_pick(
        client, member_setup['headers'],
        fixture_id=fixture_id, league_id=source_id, home=3, away=0,
    )
    _save_pick(
        client, member_setup['headers'],
        fixture_id=fixture_id, league_id=target_id, home=1, away=1,
    )

    response = client.post(
        f'/api/v1/leagues/{target_id}/predictions/copy-from',
        headers=member_setup['headers'],
        json={'source_league_id': source_id},
    )
    assert response.status_code == 200
    assert response.get_json()['updated'] == 1

    copied = client.get(
        f'/api/v1/predictions?league_id={target_id}',
        headers=member_setup['headers'],
    )
    pred = copied.get_json()['predictions'][0]
    assert pred['home_team_score'] == 3
    assert pred['away_team_score'] == 0


def test_copy_skips_kicked_off_fixtures(client, member_setup):
    with app.app_context():
        source_id = member_setup['league_id']
        target_id = _add_league(
            member_setup['user_id'],
            name='Late Copy League',
            invite_code='COPY03',
            competition_slug='ger.1',
            display_name='late_player',
        )
        past = datetime.now(timezone.utc) - timedelta(days=40)
        for league_id in (source_id, target_id):
            league = db.session.get(League, league_id)
            league.created_at = past
            league.season_started_at = past
        db.session.commit()
        locked = _add_fixture(home='Eintracht Frankfurt', away='VfB Stuttgart', days=-1)
        open_fixture = _add_fixture(home='SC Freiburg', away='Mainz 05', days=4)
        db.session.add(Game(
            user_id=member_setup['user_id'],
            league_id=source_id,
            home_team=locked.fixture_home_team,
            away_team=locked.fixture_away_team,
            home_team_score=4,
            away_team_score=0,
            game_week=locked.fixture_date,
        ))
        db.session.commit()
        open_id = open_fixture.id

    _save_pick(
        client, member_setup['headers'],
        fixture_id=open_id, league_id=source_id, home=1, away=0,
    )

    response = client.post(
        f'/api/v1/leagues/{target_id}/predictions/copy-from',
        headers=member_setup['headers'],
        json={'source_league_id': source_id},
    )
    assert response.status_code == 200
    body = response.get_json()
    assert body['copied'] == 1
    assert body['skipped_locked'] == 1

    copied = client.get(
        f'/api/v1/predictions?league_id={target_id}',
        headers=member_setup['headers'],
    )
    preds = copied.get_json()['predictions']
    assert len(preds) == 1
    assert preds[0]['home_team'] == 'SC Freiburg'
    assert preds[0]['home_team_score'] == 1


def test_copy_rejects_different_competition(client, member_setup):
    with app.app_context():
        source_id = member_setup['league_id']
        target_id = _add_league(
            member_setup['user_id'],
            name='Premier League Office',
            invite_code='COPY04',
            competition_slug='eng.1',
            display_name='epl_player',
        )

    response = client.post(
        f'/api/v1/leagues/{target_id}/predictions/copy-from',
        headers=member_setup['headers'],
        json={'source_league_id': source_id},
    )
    assert response.status_code == 400
    assert 'same competition' in response.get_json()['error']


def test_copy_rejects_league_user_does_not_belong_to(client, member_setup, outsider_setup):
    with app.app_context():
        source_id = _add_league(
            outsider_setup['user_id'],
            name='Outsider League',
            invite_code='COPY05',
            competition_slug='ger.1',
            display_name='outsider_player',
        )

    response = client.post(
        f"/api/v1/leagues/{member_setup['league_id']}/predictions/copy-from",
        headers=member_setup['headers'],
        json={'source_league_id': source_id},
    )
    assert response.status_code == 403


def test_copy_does_not_use_another_members_picks(client, member_setup):
    with app.app_context():
        source_id = member_setup['league_id']
        target_id = _add_league(
            member_setup['user_id'],
            name='Solo Copy League',
            invite_code='COPY06',
            competition_slug='ger.1',
            display_name='solo_player',
        )
        other = User(email='other-copy@smoke.test')
        other.password_hash = 'password'
        db.session.add(other)
        db.session.flush()
        db.session.add(LeagueMembership(
            user_id=other.id,
            league_id=source_id,
            display_name='other_player',
            role='player',
        ))
        fixture = _add_fixture(home='Wolfsburg', away='Augsburg')
        db.session.add(Game(
            user_id=other.id,
            league_id=source_id,
            home_team=fixture.fixture_home_team,
            away_team=fixture.fixture_away_team,
            home_team_score=5,
            away_team_score=5,
            game_week=fixture.fixture_date,
        ))
        db.session.commit()
        other_headers = auth_headers(other.id)

    response = client.post(
        f'/api/v1/leagues/{target_id}/predictions/copy-from',
        headers=member_setup['headers'],
        json={'source_league_id': source_id},
    )
    assert response.status_code == 200
    assert response.get_json()['copied'] == 0

    copied = client.get(
        f'/api/v1/predictions?league_id={target_id}',
        headers=member_setup['headers'],
    )
    assert copied.get_json()['predictions'] == []

    # The other member's source pick is untouched.
    other_source = client.get(
        f'/api/v1/predictions?league_id={source_id}',
        headers=other_headers,
    )
    assert other_source.get_json()['predictions'][0]['home_team_score'] == 5
