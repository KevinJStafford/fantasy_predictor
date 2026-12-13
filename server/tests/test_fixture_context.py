"""Tests for GET /api/v1/fixtures/<id>/context (last-5 form)."""
from datetime import datetime

from config import app, db
from models import Fixture


def _ensure_fixture_table():
    table = Fixture.__table__
    table.indexes.clear()
    table.create(db.engine, checkfirst=True)


def _clear_fixtures():
    Fixture.query.delete()
    db.session.commit()


def test_fixture_context_last_five(client):
    _ensure_fixture_table()
    with app.app_context():
        _clear_fixtures()
        past = [
            # Arsenal form: L, D, W, W, W (chrono) → results left-to-right oldest→newest
            ('Arsenal', 'Everton', 0, 1, datetime(2025, 9, 1)),
            ('Brighton', 'Arsenal', 1, 1, datetime(2025, 9, 8)),
            ('Arsenal', 'Tottenham', 2, 0, datetime(2025, 9, 15)),
            ('Chelsea', 'Arsenal', 0, 1, datetime(2025, 9, 22)),
            ('Arsenal', 'Liverpool', 3, 1, datetime(2025, 9, 29)),
            ('Chelsea', 'Fulham', 2, 0, datetime(2025, 9, 10)),
            ('Newcastle', 'Chelsea', 1, 0, datetime(2025, 9, 17)),
            ('Chelsea', 'West Ham', 1, 1, datetime(2025, 9, 24)),
        ]
        for home, away, hs, aw, dt in past:
            db.session.add(
                Fixture(
                    competition_slug='eng.1',
                    fixture_round=1,
                    fixture_date=dt,
                    fixture_home_team=home,
                    fixture_away_team=away,
                    actual_home_score=hs,
                    actual_away_score=aw,
                    is_completed=True,
                )
            )
        upcoming = Fixture(
            competition_slug='eng.1',
            fixture_round=10,
            fixture_date=datetime(2025, 10, 5),
            fixture_home_team='Arsenal',
            fixture_away_team='Chelsea',
            is_completed=False,
        )
        db.session.add(upcoming)
        db.session.commit()
        fixture_id = upcoming.id

    resp = client.get(f'/api/v1/fixtures/{fixture_id}/context')
    assert resp.status_code == 200
    data = resp.get_json()
    assert data['home_team'] == 'Arsenal'
    assert data['away_team'] == 'Chelsea'
    assert data['home_form']['results'] == ['L', 'D', 'W', 'W', 'W']
    assert len(data['home_form']['matches']) == 5
    assert data['away_form']['results'][-1] in ('W', 'D', 'L')
    assert 'h2h' not in data

    with app.app_context():
        Fixture.__table__.drop(db.engine, checkfirst=True)


def test_fixture_context_not_found(client):
    _ensure_fixture_table()
    resp = client.get('/api/v1/fixtures/999999/context')
    assert resp.status_code == 404
    with app.app_context():
        Fixture.__table__.drop(db.engine, checkfirst=True)
