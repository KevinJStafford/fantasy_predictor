"""Admin create/update of a member's score predictions."""
from datetime import datetime, timedelta

from config import app, db
from models import Fixture, Game, League


def _add_fixture(home, away, *, competition='ger.1', days=3, completed=False, home_score=None, away_score=None):
    fixture = Fixture(
        competition_slug=competition,
        fixture_round=12,
        fixture_date=datetime.utcnow() + timedelta(days=days),
        fixture_home_team=home,
        fixture_away_team=away,
        is_completed=completed,
        actual_home_score=home_score,
        actual_away_score=away_score,
    )
    db.session.add(fixture)
    db.session.flush()
    return fixture


def test_admin_can_create_and_update_member_prediction(client, member_setup):
    with app.app_context():
        league = db.session.get(League, member_setup['league_id'])
        league.created_at = datetime.utcnow() - timedelta(days=30)
        fixture = _add_fixture('Bayern Munich', 'Dortmund')
        db.session.commit()
        fixture_id = fixture.id
        home = fixture.fixture_home_team
        away = fixture.fixture_away_team
        kickoff = fixture.fixture_date

    create = client.post(
        f"/api/v1/leagues/{member_setup['league_id']}/members/{member_setup['user_id']}/predictions",
        headers=member_setup['headers'],
        json={
            'home_team': home,
            'away_team': away,
            'home_team_score': 2,
            'away_team_score': 1,
        },
    )
    assert create.status_code == 201
    created = create.get_json()
    game_id = created.get('game_id') or (created.get('game') or {}).get('id')
    assert game_id

    listed = client.get(
        f"/api/v1/leagues/{member_setup['league_id']}/members/{member_setup['user_id']}/predictions",
        headers=member_setup['headers'],
    )
    assert listed.status_code == 200
    predictions = listed.get_json()['predictions']
    assert len(predictions) == 1
    assert predictions[0]['home_team_score'] == 2
    assert predictions[0]['fixture']['id'] == fixture_id

    update = client.patch(
        f"/api/v1/leagues/{member_setup['league_id']}/games/{game_id}",
        headers=member_setup['headers'],
        json={'home_team_score': 3, 'away_team_score': 3},
    )
    assert update.status_code == 200
    game = update.get_json()['game']
    assert game['home_team_score'] == 3
    assert game['away_team_score'] == 3

    with app.app_context():
        saved = db.session.get(Game, game_id)
        assert saved.home_team_score == 3
        assert saved.away_team_score == 3
        assert saved.game_week == kickoff


def test_admin_update_scores_completed_fixture_result(client, member_setup):
    with app.app_context():
        league = db.session.get(League, member_setup['league_id'])
        league.created_at = datetime.utcnow() - timedelta(days=30)
        fixture = _add_fixture(
            'Leipzig',
            'Frankfurt',
            days=-2,
            completed=True,
            home_score=1,
            away_score=0,
        )
        game = Game(
            user_id=member_setup['user_id'],
            league_id=member_setup['league_id'],
            home_team=fixture.fixture_home_team,
            away_team=fixture.fixture_away_team,
            home_team_score=0,
            away_team_score=0,
            game_week=fixture.fixture_date,
            game_result='Loss',
        )
        db.session.add(game)
        db.session.commit()
        game_id = game.id

    update = client.patch(
        f"/api/v1/leagues/{member_setup['league_id']}/games/{game_id}",
        headers=member_setup['headers'],
        json={'home_team_score': 1, 'away_team_score': 0},
    )
    assert update.status_code == 200
    assert update.get_json()['game']['game_result'] == 'Win'
