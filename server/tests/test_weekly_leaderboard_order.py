"""Weekly leaderboard order before the current week has any points."""
from datetime import datetime

from config import app, db
from models import Fixture, League, LeagueMembership, LeagueWeekWinner, User
from tests.conftest import auth_headers
import app as flask_app


def test_weekly_sort_points_then_weeks_won_then_losses_then_name():
    rows = [
        {'display_name': 'Sean', 'points': 3, 'losses': 0, 'weeks_won': 5},
        {'display_name': 'kevin', 'points': 3, 'losses': 0, 'weeks_won': 5},
        {'display_name': 'More losses', 'points': 3, 'losses': 2, 'weeks_won': 5},
        {'display_name': 'More weeks', 'points': 3, 'losses': 4, 'weeks_won': 9},
        {'display_name': 'More points', 'points': 6, 'losses': 0, 'weeks_won': 0},
    ]
    rows.sort(key=flask_app._weekly_leaderboard_sort_key)
    assert [r['display_name'] for r in rows] == [
        'More points',
        'More weeks',
        'kevin',
        'Sean',
        'More losses',
    ]


def test_weekly_leaderboard_zero_points_orders_by_weeks_won(client):
    """Before kickoff everyone is 0-0-0-0, so rank is weeks won, then display name."""
    with app.app_context():
        specs = [
            ('sean@weekzero.test', 'Sean', 5),
            ('man@weekzero.test', 'ManDexter United', 1),
            ('kevin@weekzero.test', 'Kevin', 6),
            ('ads@weekzero.test', 'Arsenal Derangement Syndrome', 5),
        ]
        users = []
        for email, _, _ in specs:
            user = User(email=email)
            user.password_hash = 'password'
            db.session.add(user)
            users.append(user)
        db.session.flush()

        league = League(
            name='Week Zero League',
            invite_code='WEEK0',
            created_by=users[0].id,
            competition_slug='eng.1',
            leaderboard_scope='weekly',
            created_at=datetime(2026, 8, 1),
        )
        db.session.add(league)
        db.session.flush()

        for user, (_, display, _) in zip(users, specs):
            db.session.add(LeagueMembership(
                user_id=user.id,
                league_id=league.id,
                display_name=display,
                role='player',
            ))

        # Recorded winners only — no completed fixtures, so this week stays 0 points
        # and backfill does not invent extra week wins.
        round_owners = (
            [users[0].id] * 5
            + [users[1].id]
            + [users[2].id] * 6
            + [users[3].id] * 5
        )
        for round_num, uid in enumerate(round_owners, start=1):
            db.session.add(LeagueWeekWinner(
                league_id=league.id,
                fixture_round=round_num,
                user_id=uid,
            ))

        db.session.add(Fixture(
            competition_slug='eng.1',
            fixture_round=16,
            fixture_date=datetime(2026, 12, 20, 15, 0, 0),
            fixture_home_team='Arsenal',
            fixture_away_team='Chelsea',
            is_completed=False,
        ))
        db.session.commit()
        league_id = league.id
        headers = auth_headers(users[0].id)

    resp = client.get(f'/api/v1/leagues/{league_id}/leaderboard', headers=headers)
    assert resp.status_code == 200
    body = resp.get_json()
    assert body['scope'] == 'weekly'
    assert body['current_round'] == 16
    rows = body['leaderboard']
    assert [r['points'] for r in rows] == [0, 0, 0, 0]
    assert [r['wins'] for r in rows] == [0, 0, 0, 0]
    assert [r['weeks_won'] for r in rows] == [6, 5, 5, 1]
    assert [r['display_name'] for r in rows] == [
        'Kevin',
        'Arsenal Derangement Syndrome',
        'Sean',
        'ManDexter United',
    ]
