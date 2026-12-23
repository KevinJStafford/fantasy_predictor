import React, { useCallback, useState } from 'react'
import { TextField, Button, Box, InputAdornment, IconButton, Alert, Stack } from '@mui/material'
import { Visibility, VisibilityOff } from '@mui/icons-material'
import { useFormik } from 'formik'
import * as yup from 'yup'
import { useHistory, useLocation } from 'react-router-dom'
import { apiUrl } from '../utils/api'
import { saveToken } from '../utils/auth'
import { writeCurrentUserSnapshot } from '../utils/currentUserSnapshot'
import AuthShell, { AuthLink } from './AuthShell'
import TurnstileField from './TurnstileField'
import { turnstileEnabled } from '../utils/turnstile'

function getNextRedirect(location) {
    const params = new URLSearchParams(location.search)
    const next = params.get('next')
    if (next && next.startsWith('/')) return next
    return '/leagues'
}

const HONEYPOT_SX = {
    position: 'absolute',
    left: '-10000px',
    width: '1px',
    height: '1px',
    overflow: 'hidden',
}

function Signup({ setUser }) {
    const history = useHistory()
    const location = useLocation()
    const redirectTo = getNextRedirect(location)
    const [showPassword, setShowPassword] = useState(false)
    const [submitting, setSubmitting] = useState(false)
    const [signupError, setSignupError] = useState(null)
    const [formStartedAt] = useState(() => Date.now())
    const [website, setWebsite] = useState('')
    const [turnstileToken, setTurnstileToken] = useState('')
    const handleTurnstileToken = useCallback((token) => setTurnstileToken(token || ''), [])

    const signupSchema = yup.object().shape({
        email: yup.string().email('Invalid email').required('Email is required'),
        password: yup.string()
            .min(5, 'Password is too short!')
            .max(72, 'Password is too long!')
            .required('Password is required'),
        confirm_password: yup.string()
            .oneOf([yup.ref('password'), null], 'Passwords must match')
            .required('Please confirm your password'),
    })

    const formik = useFormik({
        initialValues: {
            email: '',
            password: '',
            confirm_password: '',
        },
        validationSchema: signupSchema,
        onSubmit: (values) => {
            if (turnstileEnabled() && !turnstileToken) {
                setSignupError('Please complete the signup check and try again.')
                return
            }
            setSubmitting(true)
            setSignupError(null)
            fetch(apiUrl('/api/v1/users'), {
                method: 'POST',
                headers: {
                    'Content-type': 'application/json',
                },
                body: JSON.stringify({
                    email: values.email,
                    password: values.password,
                    confirm_password: values.confirm_password,
                    website,
                    form_started_at: formStartedAt,
                    turnstile_token: turnstileToken,
                }),
            }).then((resp) => {
                if (resp.ok) {
                    resp.json().then(({ user, token }) => {
                        if (token) {
                            saveToken(token)
                        }
                        writeCurrentUserSnapshot(user)
                        setUser(user)
                        window.dispatchEvent(new Event('user-updated'))
                        history.push(redirectTo)
                    })
                } else {
                    resp.json().then((data) => {
                        setSignupError(data.error || 'Signup failed. Please try again.')
                    }).catch(() => setSignupError('Signup failed. Please try again.'))
                }
            }).catch(() => {
                setSignupError('Failed to connect to server. Please try again.')
            }).finally(() => setSubmitting(false))
        },
    })

    const passwordToggle = (
        <InputAdornment position="end">
            <IconButton
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword((prev) => !prev)}
                onMouseDown={(e) => e.preventDefault()}
                edge="end"
            >
                {showPassword ? <VisibilityOff /> : <Visibility />}
            </IconButton>
        </InputAdornment>
    )

    return (
        <AuthShell
            title="Join the game"
            subtitle="Create an account, join a league, and start predicting."
            footer={
                <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    Already have an account?{' '}
                    <AuthLink to={`/login${location.search || ''}`}>Sign in</AuthLink>
                </Box>
            }
        >
            {signupError && (
                <Alert severity="error" sx={{ mb: 2 }}>
                    {signupError}
                </Alert>
            )}
            <Box component="form" onSubmit={formik.handleSubmit} sx={{ position: 'relative' }}>
                <Stack spacing={2}>
                    <Box aria-hidden="true" sx={HONEYPOT_SX}>
                        <label htmlFor="website">Website</label>
                        <input
                            id="website"
                            name="website"
                            type="text"
                            tabIndex={-1}
                            autoComplete="off"
                            value={website}
                            onChange={(event) => setWebsite(event.target.value)}
                        />
                    </Box>
                    <TextField
                        fullWidth
                        id="email"
                        name="email"
                        label="Email"
                        type="email"
                        autoComplete="email"
                        error={formik.touched.email && !!formik.errors.email}
                        helperText={formik.touched.email && formik.errors.email}
                        required
                        value={formik.values.email}
                        onChange={formik.handleChange}
                        onBlur={formik.handleBlur}
                    />
                    <TextField
                        fullWidth
                        id="password"
                        name="password"
                        label="Password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        error={formik.touched.password && !!formik.errors.password}
                        helperText={formik.touched.password && formik.errors.password}
                        required
                        value={formik.values.password}
                        onChange={formik.handleChange}
                        onBlur={formik.handleBlur}
                        InputProps={{ endAdornment: passwordToggle }}
                    />
                    <TextField
                        fullWidth
                        id="confirm_password"
                        name="confirm_password"
                        label="Confirm password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        error={formik.touched.confirm_password && !!formik.errors.confirm_password}
                        helperText={formik.touched.confirm_password && formik.errors.confirm_password}
                        required
                        value={formik.values.confirm_password}
                        onChange={formik.handleChange}
                        onBlur={formik.handleBlur}
                        InputProps={{ endAdornment: passwordToggle }}
                    />
                    <TurnstileField onToken={handleTurnstileToken} />
                    <Button
                        fullWidth
                        size="large"
                        variant="contained"
                        color="primary"
                        type="submit"
                        disabled={submitting}
                        sx={{ mt: 1 }}
                    >
                        {submitting ? 'Creating account…' : 'Create account'}
                    </Button>
                </Stack>
            </Box>
        </AuthShell>
    )
}

export default Signup
